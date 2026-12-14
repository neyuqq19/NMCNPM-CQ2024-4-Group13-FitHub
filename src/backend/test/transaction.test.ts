import "reflect-metadata";
import test from "node:test";
import assert from "node:assert/strict";
import { Prisma, PrismaClient } from "@prisma/client";
import { ConflictException } from "@nestjs/common";
import { transactionWithStartRetry } from "../src/database/transaction";

const startError = () => new Prisma.PrismaClientKnownRequestError("Transaction API error", {
  code: "P2028", clientVersion: "test", meta: { error: "Unable to start a transaction in the given time." },
});
const client = (transaction: (work: (tx: Prisma.TransactionClient) => Promise<unknown>) => Promise<unknown>) => ({ $transaction: transaction }) as unknown as PrismaClient;

test("transaction: retry acquisition once and execute business callback exactly once", async () => {
  let acquisitions = 0, writes = 0;
  const tx = {} as Prisma.TransactionClient;
  const db = client(async work => { if (++acquisitions === 1) throw startError(); return work(tx); });
  assert.equal(await transactionWithStartRetry(db, async actual => { assert.equal(actual,tx); writes++; return 42; }),42);
  assert.equal(acquisitions,2); assert.equal(writes,1);
});

test("transaction: persistent acquisition failures return a safe 503 after five attempts without writes", async () => {
  let acquisitions = 0, writes = 0;
  const db = client(async () => { acquisitions++; throw startError(); });
  await assert.rejects(transactionWithStartRetry(db, async () => { writes++; }), (e:any) => e.getStatus()===503 && e.getResponse().code==="TRANSACTION_BUSY");
  assert.equal(acquisitions,5); assert.equal(writes,0);
});

test("transaction: four start failures still run the callback once and preserve transaction options", async () => {
  let acquisitions=0, writes=0;
  const options={timeout:15000,maxWait:2000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
  const db={$transaction:async (work:(tx:Prisma.TransactionClient)=>Promise<number>,actual:unknown)=>{
    assert.equal(actual,options);
    if(++acquisitions<5)throw startError();
    return work({} as Prisma.TransactionClient);
  }} as unknown as PrismaClient;
  assert.equal(await transactionWithStartRetry(db,async()=>{writes++;return 42;},options),42);
  assert.equal(acquisitions,5);assert.equal(writes,1);
});

test("transaction: never retry once the callback started, even for the same P2028 signature", async () => {
  let acquisitions = 0, writes = 0;
  const error = startError();
  const db = client(async work => { acquisitions++; return work({} as Prisma.TransactionClient); });
  await assert.rejects(transactionWithStartRetry(db, async () => { writes++; throw error; }),e=>e===error);
  assert.equal(acquisitions,1); assert.equal(writes,1);
});

test("transaction: execution/commit failures and domain conflicts are not replayed", async () => {
  for(const error of [new Error("commit response lost"),new ConflictException({code:"INCIDENT_CLOSED"}),new Prisma.PrismaClientKnownRequestError("expired",{code:"P2028",clientVersion:"test",meta:{error:"Transaction already closed"}})]){
    let acquisitions = 0, writes = 0;
    const db=client(async work=>{acquisitions++;await work({} as Prisma.TransactionClient);throw error;});
    await assert.rejects(transactionWithStartRetry(db,async()=>{writes++;}),e=>e===error);
    assert.equal(acquisitions,1);assert.equal(writes,1);
  }
});

test("transaction: unrelated connection errors before callback are not blindly retried", async () => {
  let acquisitions=0;
  const error=new Error("connection unavailable");
  await assert.rejects(transactionWithStartRetry(client(async()=>{acquisitions++;throw error;}),async()=>{}),e=>e===error);
  assert.equal(acquisitions,1);
});

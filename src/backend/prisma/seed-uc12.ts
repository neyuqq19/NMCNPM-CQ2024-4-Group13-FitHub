import {
  EquipmentCategory,
  ExerciseEquipmentCode,
  ExerciseMediaType,
  ExerciseStatus,
  MovementPatternCode,
  MuscleGroupCode,
  PrismaClient,
} from "@prisma/client";

const collapseLower = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

export interface SeedExerciseDef {
  id: string;
  code: string;
  name: string;
  status: ExerciseStatus;
  primaryMuscle: MuscleGroupCode;
  secondaryMuscles: MuscleGroupCode[];
  movementPattern: MovementPatternCode;
  equipmentCode: ExerciseEquipmentCode;
  equipmentCategory?: EquipmentCategory;
  instructions: string[];
  safetyNotes: string[];
  commonMistakes: string[];
  contraindications: string[];
  media: {
    type: ExerciseMediaType;
    url: string;
    thumbnailUrl?: string;
    sortOrder: number;
  }[];
}

export const UC12_SEED_EXERCISES: SeedExerciseDef[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    code: "EX-BENCH-BARBELL",
    name: "Bench Press",
    status: "ACTIVE",
    primaryMuscle: "CHEST",
    secondaryMuscles: ["TRICEPS", "SHOULDERS"],
    movementPattern: "PUSH",
    equipmentCode: "BARBELL",
    equipmentCategory: "STRENGTH",
    instructions: [
      "Nằm ngửa trên ghế phẳng, hai chân đặt vững trên sàn.",
      "Nắm thanh đòn rộng hơn vai một chút, hạ có kiểm soát về giữa ngực.",
      "Đẩy thẳng lên và thở ra đều.",
    ],
    safetyNotes: [
      "Luôn khóa chốt an toàn hoặc có người đỡ khi nâng tạ nặng.",
      "Giữ bả vai ép chặt xuống ghế.",
    ],
    commonMistakes: ["Nảy thanh đòn lên ngực", "Nhấc mông khỏi ghế"],
    contraindications: ["SHOULDER_PAIN", "WRIST_PAIN"],
    media: [
      {
        type: "VIDEO",
        url: "https://cdn.fithub.local/exercises/bench-press.mp4",
        thumbnailUrl: "https://cdn.fithub.local/exercises/bench-press-thumb.jpg",
        sortOrder: 0,
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    code: "EX-DUMBBELL-PRESS",
    name: "Dumbbell Chest Press",
    status: "ACTIVE",
    primaryMuscle: "CHEST",
    secondaryMuscles: ["TRICEPS", "SHOULDERS"],
    movementPattern: "PUSH",
    equipmentCode: "DUMBBELL",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Nằm trên ghế phẳng với hai tạ đơn ngang ngực.",
      "Đẩy hai tạ lên trên thẳng tay nhưng không khóa khớp khuỷu.",
      "Hạ tạ chậm rãi về vị trí ban đầu.",
    ],
    safetyNotes: ["Giữ cổ tay thẳng trục với cẳng tay."],
    commonMistakes: ["Mở khuỷu tay quá 90 độ gây áp lực khớp vai"],
    contraindications: ["SHOULDER_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    code: "EX-PUSHUP-BW",
    name: "Push-up",
    status: "ACTIVE",
    primaryMuscle: "CHEST",
    secondaryMuscles: ["TRICEPS", "CORE"],
    movementPattern: "PUSH",
    equipmentCode: "BODYWEIGHT",
    instructions: [
      "Chống hai tay rộng hơn vai, thân người tạo thành đường thẳng.",
      "Hạ ngực xuống gần sàn rồi đẩy trở lại.",
    ],
    safetyNotes: ["Siết cơ bụng, tránh võng lưng dưới."],
    commonMistakes: ["Xệ hông hoặc đẩy đầu về trước"],
    contraindications: ["WRIST_PAIN"],
    media: [
      {
        type: "GIF",
        url: "https://cdn.fithub.local/exercises/push-up.gif",
        sortOrder: 0,
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    code: "EX-CHEST-MACHINE",
    name: "Seated Chest Press Machine",
    status: "ACTIVE",
    primaryMuscle: "CHEST",
    secondaryMuscles: ["TRICEPS", "SHOULDERS"],
    movementPattern: "PUSH",
    equipmentCode: "MACHINE",
    equipmentCategory: "STRENGTH",
    instructions: [
      "Điều chỉnh chiều cao ghế sao cho tay cầm ngang giữa ngực.",
      "Đẩy tay cầm về phía trước có kiểm soát.",
    ],
    safetyNotes: ["Không thả tạ rơi tự do khi kết thúc hiệp."],
    commonMistakes: ["Nhún vai lên quá cao"],
    contraindications: [],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    code: "EX-DEADLIFT-BARBELL",
    name: "Deadlift",
    status: "ACTIVE",
    primaryMuscle: "BACK",
    secondaryMuscles: ["HAMSTRINGS", "GLUTES", "CORE"],
    movementPattern: "HINGE",
    equipmentCode: "BARBELL",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Đứng hai chân rộng bằng hông, thanh đòn sát ống đồng.",
      "Giữ lưng trung tính, đẩy hông về trước để nâng tạ.",
    ],
    safetyNotes: ["Ngừng ngay nếu thấy đau nhói vùng thắt lưng."],
    commonMistakes: ["Cong lưng dưới khi kéo tạ"],
    contraindications: ["LOWER_BACK_PAIN", "POST_SURGERY"],
    media: [
      {
        type: "VIDEO",
        url: "https://cdn.fithub.local/exercises/deadlift.mp4",
        thumbnailUrl: "https://cdn.fithub.local/exercises/deadlift-thumb.jpg",
        sortOrder: 0,
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    code: "EX-PULLUP-BW",
    name: "Pull-up",
    status: "ACTIVE",
    primaryMuscle: "BACK",
    secondaryMuscles: ["BICEPS", "CORE"],
    movementPattern: "PULL",
    equipmentCode: "BODYWEIGHT",
    instructions: [
      "Nắm xà đơn rộng hơn vai, kéo thân người lên cho đến khi cằm qua xà.",
      "Hạ xuống có kiểm soát.",
    ],
    safetyNotes: ["Tránh đung đưa lấy đà quá mức."],
    commonMistakes: ["Không xuống hết biên độ"],
    contraindications: ["SHOULDER_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111107",
    code: "EX-LAT-PULLDOWN",
    name: "Lat Pulldown",
    status: "ACTIVE",
    primaryMuscle: "BACK",
    secondaryMuscles: ["BICEPS"],
    movementPattern: "PULL",
    equipmentCode: "CABLE",
    equipmentCategory: "STRENGTH",
    instructions: [
      "Ngồi cố định đùi dưới đệm, kéo thanh xà về phía ngực trên.",
      "Giữ thân ổn định và nhả tạ chậm rãi.",
    ],
    safetyNotes: ["Không ngả người quá sâu về sau."],
    commonMistakes: ["Kéo thanh xà ra sau gáy"],
    contraindications: [],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111108",
    code: "EX-SQUAT-BARBELL",
    name: "Back Squat",
    status: "ACTIVE",
    primaryMuscle: "QUADS",
    secondaryMuscles: ["GLUTES", "CORE"],
    movementPattern: "SQUAT",
    equipmentCode: "BARBELL",
    equipmentCategory: "STRENGTH",
    instructions: [
      "Đặt thanh đòn lên cầu vai, chân rộng bằng vai.",
      "Hạ hông xuống sâu có kiểm soát, đầu gối hướng theo mũi chân.",
    ],
    safetyNotes: ["Đặt thanh bảo hiểm trong rack trước khi tập nặng."],
    commonMistakes: ["Đầu gối sụp vào trong"],
    contraindications: ["KNEE_PAIN", "LOWER_BACK_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111109",
    code: "EX-GOBLET-SQUAT",
    name: "Goblet Squat",
    status: "ACTIVE",
    primaryMuscle: "QUADS",
    secondaryMuscles: ["GLUTES", "CORE"],
    movementPattern: "SQUAT",
    equipmentCode: "DUMBBELL",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Ôm một quả tạ đơn trước ngực, giữ lưng thẳng.",
      "Hạ hông xuống và đẩy lên bằng gót chân.",
    ],
    safetyNotes: ["Giữ ngực mở và không nhón gót."],
    commonMistakes: ["Gù lưng khi xuống sâu"],
    contraindications: ["KNEE_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111110",
    code: "EX-PLANK-BW",
    name: "Plank",
    status: "ACTIVE",
    primaryMuscle: "CORE",
    secondaryMuscles: ["SHOULDERS"],
    movementPattern: "CORE",
    equipmentCode: "BODYWEIGHT",
    instructions: [
      "Chống khuỷu tay vuông góc vai, giữ thân người thẳng từ đầu tới gót.",
      "Siết bụng và hít thở đều.",
    ],
    safetyNotes: ["Không nín thở trong lúc giữ plank."],
    commonMistakes: ["Võng lưng hoặc đẩy mông quá cao"],
    contraindications: [],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111111",
    code: "EX-TREADMILL-WALK",
    name: "Incline Treadmill Walk",
    status: "ACTIVE",
    primaryMuscle: "FULL_BODY",
    secondaryMuscles: ["CALVES", "GLUTES"],
    movementPattern: "CARDIO",
    equipmentCode: "CARDIO_MACHINE",
    equipmentCategory: "CARDIO",
    instructions: [
      "Thiết lập độ dốc vừa phải và tốc độ đi bộ ổn định.",
      "Giữ nhịp thở đều, không bám chặt vào tay vịn.",
    ],
    safetyNotes: ["Gắn kẹp dừng khẩn cấp trước khi khởi động máy."],
    commonMistakes: ["Bước quá dài hoặc gồng vai"],
    contraindications: ["CARDIO_RESTRICTION"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111112",
    code: "EX-ARCHIVED-LEGACY",
    name: "Legacy Removed Exercise",
    status: "ARCHIVED",
    primaryMuscle: "CHEST",
    secondaryMuscles: [],
    movementPattern: "PUSH",
    equipmentCode: "OTHER",
    instructions: ["Bài tập đã lưu trữ để kiểm thử lọc ACTIVE."],
    safetyNotes: [],
    commonMistakes: [],
    contraindications: [],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111113",
    code: "EX-OHP-BARBELL",
    name: "Overhead Press",
    status: "ACTIVE",
    primaryMuscle: "SHOULDERS",
    secondaryMuscles: ["TRICEPS", "CORE"],
    movementPattern: "PUSH",
    equipmentCode: "BARBELL",
    equipmentCategory: "STRENGTH",
    instructions: [
      "Đứng thẳng, hai chân rộng bằng vai, giữ thanh đòn ngang vai trên.",
      "Siết cơ bụng và mông, đẩy thẳng thanh đòn qua đầu.",
    ],
    safetyNotes: ["Không ưỡn thắt lưng quá mức khi đẩy tạ qua đầu."],
    commonMistakes: ["Đẩy hông về trước quá nhiều"],
    contraindications: ["SHOULDER_PAIN", "LOWER_BACK_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111114",
    code: "EX-CURL-DUMBBELL",
    name: "Dumbbell Bicep Curl",
    status: "ACTIVE",
    primaryMuscle: "BICEPS",
    secondaryMuscles: [],
    movementPattern: "PULL",
    equipmentCode: "DUMBBELL",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Đứng thẳng, hai tay cầm tạ đơn dọc thân người.",
      "Gập khuỷu tay đưa tạ lên vai, giữ bả vai và khuỷu cố định.",
    ],
    safetyNotes: ["Không vung lưng để lấy đà nâng tạ."],
    commonMistakes: ["Đưa khuỷu tay ra trước quá nhiều"],
    contraindications: ["WRIST_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111115",
    code: "EX-TRICEP-PUSHDOWN",
    name: "Cable Tricep Pushdown",
    status: "ACTIVE",
    primaryMuscle: "TRICEPS",
    secondaryMuscles: [],
    movementPattern: "PUSH",
    equipmentCode: "CABLE",
    equipmentCategory: "STRENGTH",
    instructions: [
      "Đứng trước máy cáp, ép sát hai khuỷu tay vào mạn sườn.",
      "Đẩy tay cầm xuống hết biên độ rồi nhả lên có kiểm soát.",
    ],
    safetyNotes: ["Giữ cổ tay trung tính khi đẩy xuống."],
    commonMistakes: ["Mở rộng khuỷu tay sang hai bên"],
    contraindications: ["WRIST_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111116",
    code: "EX-RDL-BARBELL",
    name: "Romanian Deadlift",
    status: "ACTIVE",
    primaryMuscle: "HAMSTRINGS",
    secondaryMuscles: ["GLUTES", "BACK"],
    movementPattern: "HINGE",
    equipmentCode: "BARBELL",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Giữ gối hơi chùng, đẩy hông ra sau và hạ thanh đòn dọc theo đùi.",
      "Cảm nhận căng cơ đùi sau rồi siết mông đẩy hông đứng thẳng lại.",
    ],
    safetyNotes: ["Luôn giữ lưng phẳng trong suốt biên độ."],
    commonMistakes: ["Cong lưng dưới hoặc hạ tạ quá xa ống đồng"],
    contraindications: ["LOWER_BACK_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111117",
    code: "EX-KB-SWING",
    name: "Kettlebell Swing",
    status: "ACTIVE",
    primaryMuscle: "GLUTES",
    secondaryMuscles: ["HAMSTRINGS", "CORE"],
    movementPattern: "HINGE",
    equipmentCode: "KETTLEBELL",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Đứng rộng hơn vai, gập hông đưa tạ ấm ra sau giữa hai chân.",
      "Đạp hông mạnh về trước để vung tạ lên ngang ngực.",
    ],
    safetyNotes: ["Dùng lực phát từ hông, không dùng vai nhấc tạ."],
    commonMistakes: ["Ngồi xổm (squat) thay vì gập hông (hinge)"],
    contraindications: ["LOWER_BACK_PAIN"],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111118",
    code: "EX-CALF-RAISE-BW",
    name: "Standing Calf Raise",
    status: "ACTIVE",
    primaryMuscle: "CALVES",
    secondaryMuscles: [],
    movementPattern: "PUSH",
    equipmentCode: "BODYWEIGHT",
    instructions: [
      "Đứng thẳng, mũi chân đặt trên bục hoặc sàn phẳng.",
      "Nhón gót lên cao nhất có thể, giữ 1 giây rồi hạ chậm xuống.",
    ],
    safetyNotes: ["Bám nhẹ vào điểm tựa nếu cần giữ thăng bằng."],
    commonMistakes: ["Nhún quá nhanh không giữ ở điểm cao nhất"],
    contraindications: [],
    media: [],
  },
  {
    id: "11111111-1111-4111-8111-111111111119",
    code: "EX-BENCH-DIP",
    name: "Bench Dip",
    status: "ACTIVE",
    primaryMuscle: "TRICEPS",
    secondaryMuscles: ["CHEST", "SHOULDERS"],
    movementPattern: "PUSH",
    equipmentCode: "BENCH",
    equipmentCategory: "FREE_WEIGHT",
    instructions: [
      "Đặt hai tay lên mép ghế phía sau lưng, duỗi chân về trước.",
      "Hạ thân người xuống đến khi khuỷu tay đạt khoảng 90 độ rồi đẩy lên.",
    ],
    safetyNotes: ["Giữ lưng sát mép ghế để tránh quá tải khớp vai."],
    commonMistakes: ["Hạ quá sâu làm vai xoay vào trong"],
    contraindications: ["SHOULDER_PAIN", "WRIST_PAIN"],
    media: [],
  },
];

export async function seedUc12Catalog(prisma: PrismaClient) {
  for (const item of UC12_SEED_EXERCISES) {
    const normalizedName = collapseLower(item.name);
    await prisma.exercise.upsert({
      where: { code: item.code },
      create: {
        id: item.id,
        code: item.code,
        name: item.name,
        normalizedName,
        status: item.status,
        primaryMuscle: item.primaryMuscle,
        secondaryMuscles: item.secondaryMuscles,
        movementPattern: item.movementPattern,
        equipmentCode: item.equipmentCode,
        equipmentCategory: item.equipmentCategory ?? null,
        instructions: item.instructions,
        safetyNotes: item.safetyNotes,
        commonMistakes: item.commonMistakes,
        contraindications: item.contraindications,
        media: {
          create: item.media.map((m) => ({
            type: m.type,
            url: m.url,
            thumbnailUrl: m.thumbnailUrl ?? null,
            sortOrder: m.sortOrder,
          })),
        },
      },
      update: {
        name: item.name,
        normalizedName,
        status: item.status,
        primaryMuscle: item.primaryMuscle,
        secondaryMuscles: item.secondaryMuscles,
        movementPattern: item.movementPattern,
        equipmentCode: item.equipmentCode,
        equipmentCategory: item.equipmentCategory ?? null,
        instructions: item.instructions,
        safetyNotes: item.safetyNotes,
        commonMistakes: item.commonMistakes,
        contraindications: item.contraindications,
      },
    });
  }

  // Controlled legacy backfill: only link when exerciseKey matches uniquely to one ACTIVE/existing catalog normalizedName.
  const exercises = await prisma.exercise.findMany({
    select: { id: true, normalizedName: true },
  });
  const byNormalized = new Map<string, string[]>();
  for (const ex of exercises) {
    const list = byNormalized.get(ex.normalizedName) ?? [];
    list.push(ex.id);
    byNormalized.set(ex.normalizedName, list);
  }
  for (const [normName, ids] of byNormalized.entries()) {
    if (ids.length !== 1) continue;
    const exerciseId = ids[0];
    await prisma.workoutExercise.updateMany({
      where: { exerciseKey: normName, exerciseId: null },
      data: { exerciseId },
    });
    await prisma.personalRecord.updateMany({
      where: { exerciseKey: normName, exerciseId: null },
      data: { exerciseId },
    });
  }

  // Seed QA sessions for UC14 (performedAt RED/YELLOW/GREEN) and UC19 (IN_PROGRESS replace)
  const hv001 = await prisma.memberProfile.findUnique({ where: { memberCode: "HV001" } });
  if (hv001) {
    const now = new Date();
    const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
    const ymd = (d: Date) =>
      new Date(
        `${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d)}T00:00:00Z`,
      );

    const qaSessions = [
      {
        title: "[QA-UC14] Ngực mới tập (RED <48h)",
        performedAt: hoursAgo(24),
        status: "COMPLETED" as const,
        exercises: [
          {
            exerciseId: "11111111-1111-4111-8111-111111111101",
            exerciseName: "Bench Press",
            exerciseKey: "bench press",
            isCompleted: true,
            sets: [{ setNumber: 1, setType: "R" as const, reps: 5, weightKg: 75, estimated1RM: 87.5 }],
          },
        ],
      },
      {
        title: "[QA-UC14] Lưng đang hồi phục (YELLOW 48-72h)",
        performedAt: hoursAgo(60),
        status: "COMPLETED" as const,
        exercises: [
          {
            exerciseId: "11111111-1111-4111-8111-111111111105",
            exerciseName: "Deadlift",
            exerciseKey: "deadlift",
            isCompleted: true,
            sets: [{ setNumber: 1, setType: "R" as const, reps: 5, weightKg: 120, estimated1RM: 140 }],
          },
        ],
      },
      {
        title: "[QA-UC14] Chân đã hồi phục (GREEN >=72h)",
        performedAt: hoursAgo(80),
        status: "COMPLETED" as const,
        exercises: [
          {
            exerciseId: "11111111-1111-4111-8111-111111111108",
            exerciseName: "Back Squat",
            exerciseKey: "back squat",
            isCompleted: true,
            sets: [{ setNumber: 1, setType: "R" as const, reps: 5, weightKg: 100, estimated1RM: 116.67 }],
          },
        ],
      },
      {
        title: "[QA-UC19] Buổi tập đang diễn ra (IN_PROGRESS)",
        performedAt: null,
        status: "IN_PROGRESS" as const,
        exercises: [
          {
            exerciseId: "11111111-1111-4111-8111-111111111101",
            exerciseName: "Bench Press",
            exerciseKey: "bench press",
            isCompleted: true,
            sets: [{ setNumber: 1, setType: "R" as const, reps: 8, weightKg: 60, estimated1RM: 76 }],
          },
          {
            exerciseId: "11111111-1111-4111-8111-111111111102",
            exerciseName: "Dumbbell Chest Press",
            exerciseKey: "dumbbell chest press",
            isCompleted: false,
            sets: [{ setNumber: 1, setType: "R" as const, reps: 10, weightKg: 20, estimated1RM: 26.67 }],
          },
        ],
      },
    ];

    for (const qs of qaSessions) {
      const exists = await prisma.workoutSession.findFirst({
        where: { memberId: hv001.id, title: qs.title },
        select: { id: true },
      });
      if (exists) continue;
      await prisma.workoutSession.create({
        data: {
          memberId: hv001.id,
          title: qs.title,
          performedOn: ymd(qs.performedAt ?? now),
          performedAt: qs.performedAt,
          status: qs.status,
          totalVolume: qs.exercises
            .flatMap((e) => e.sets)
            .reduce((sum, s) => sum + s.reps * s.weightKg, 0),
          exercises: {
            create: qs.exercises.map((e, idx) => ({
              exerciseId: e.exerciseId,
              exerciseName: e.exerciseName,
              exerciseKey: e.exerciseKey,
              orderIndex: idx,
              isCompleted: e.isCompleted,
              sets: { create: e.sets },
            })),
          },
        },
      });
    }
  }
}

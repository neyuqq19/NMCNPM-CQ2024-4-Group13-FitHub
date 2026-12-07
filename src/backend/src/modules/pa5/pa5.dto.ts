import {
  ArrayMaxSize,
  ArrayUnique,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from "class-validator";

export class ConfirmCompletionDto {
  @IsUUID() requestId!: string;
  @IsString() @MinLength(1) @MaxLength(1024) qrPayload!: string;
}
export class RejectIncidentDto {
  @IsUUID() requestId!: string;
  @IsString() @MinLength(1) @MaxLength(1000) reason!: string;
}
export enum IncidentKind {
  DAMAGE = "DAMAGE",
  ELECTRICAL = "ELECTRICAL",
  NOISE = "NOISE",
  OTHER = "OTHER",
}
export class CreateReporterIncidentDto {
  @IsUUID() requestId!: string;
  @IsUUID() equipmentId!: string;
  @IsEnum(IncidentKind) incidentType!: IncidentKind;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  imageIds?: string[];
}
export class SupplementIncidentDto {
  @IsUUID() requestId!: string;
  @IsString() @MinLength(1) @MaxLength(1000) description!: string;
  @IsOptional()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  imageIds?: string[];
}

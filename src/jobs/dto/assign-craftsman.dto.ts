import { IsUUID } from 'class-validator';

export class AssignCraftsmanDto {
  @IsUUID()
  craftsmanId: string;
}
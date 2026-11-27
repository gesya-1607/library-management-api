import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';

export class QueryMemberDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Parameter name harus berupa teks' })
  name?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Parameter search harus berupa teks' })
  search?: string;
}

import { IsDateString, IsOptional } from 'class-validator';

export class ReturnLoanDto {
  @IsOptional()
  @IsDateString(
    {},
    { message: 'returnDate harus berupa format tanggal ISO 8601 yang valid' },
  )
  returnDate?: string;
}

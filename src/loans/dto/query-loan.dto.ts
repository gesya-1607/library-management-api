import { IsEnum, IsOptional } from 'class-validator';
import { LoanStatus } from '@prisma/client';

export class QueryLoanDto {
  @IsOptional()
  @IsEnum(LoanStatus, {
    message: 'Status harus berupa BORROWED atau RETURNED',
  })
  status?: LoanStatus;
}

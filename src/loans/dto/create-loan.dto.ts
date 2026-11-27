import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';

export class LoanItemInputDto {
  @IsInt({ message: 'bookId harus berupa bilangan bulat' })
  @Min(1, { message: 'bookId harus bernilai minimal 1' })
  bookId!: number;

  @IsInt({ message: 'Jumlah buku (quantity) harus berupa bilangan bulat' })
  @Min(1, { message: 'Jumlah buku yang dipinjam harus lebih dari nol' })
  quantity!: number;
}

export class CreateLoanDto {
  @IsInt({ message: 'memberId harus berupa bilangan bulat' })
  @Min(1, { message: 'memberId harus bernilai minimal 1' })
  memberId!: number;

  @IsArray({ message: 'Daftar buku (items) harus berupa array' })
  @ArrayMinSize(1, { message: 'Minimal harus meminjam satu buku' })
  @ValidateNested({ each: true })
  @Type(() => LoanItemInputDto)
  items!: LoanItemInputDto[];

  @IsOptional()
  @IsDateString(
    {},
    { message: 'loanDate harus berupa format tanggal ISO 8601 yang valid' },
  )
  loanDate?: string;
}

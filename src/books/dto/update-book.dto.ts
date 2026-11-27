import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateBookDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Judul buku harus berupa teks' })
  @IsNotEmpty({ message: 'Judul buku tidak boleh kosong' })
  @MaxLength(255, { message: 'Judul buku maksimal 255 karakter' })
  title?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Nama penulis harus berupa teks' })
  @IsNotEmpty({ message: 'Nama penulis tidak boleh kosong' })
  @MaxLength(255, { message: 'Nama penulis maksimal 255 karakter' })
  author?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'ISBN harus berupa teks' })
  @IsNotEmpty({ message: 'ISBN tidak boleh kosong' })
  @MaxLength(50, { message: 'ISBN maksimal 50 karakter' })
  isbn?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Nama penerbit harus berupa teks' })
  @IsNotEmpty({ message: 'Nama penerbit tidak boleh kosong' })
  @MaxLength(255, { message: 'Nama penerbit maksimal 255 karakter' })
  publisher?: string;

  @IsOptional()
  @IsInt({ message: 'Stok buku harus berupa bilangan bulat' })
  @Min(0, { message: 'Stok buku tidak boleh negatif' })
  stock?: number;
}

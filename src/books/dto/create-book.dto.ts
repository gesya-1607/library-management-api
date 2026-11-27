import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBookDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Judul buku harus berupa teks' })
  @IsNotEmpty({ message: 'Judul buku wajib diisi' })
  @MaxLength(255, { message: 'Judul buku maksimal 255 karakter' })
  title!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Nama penulis harus berupa teks' })
  @IsNotEmpty({ message: 'Nama penulis wajib diisi' })
  @MaxLength(255, { message: 'Nama penulis maksimal 255 karakter' })
  author!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'ISBN harus berupa teks' })
  @IsNotEmpty({ message: 'ISBN wajib diisi' })
  @MaxLength(50, { message: 'ISBN maksimal 50 karakter' })
  isbn!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Nama penerbit harus berupa teks' })
  @IsNotEmpty({ message: 'Nama penerbit wajib diisi' })
  @MaxLength(255, { message: 'Nama penerbit maksimal 255 karakter' })
  publisher!: string;

  @IsInt({ message: 'Stok buku harus berupa bilangan bulat' })
  @Min(0, { message: 'Stok buku tidak boleh negatif' })
  stock!: number;
}

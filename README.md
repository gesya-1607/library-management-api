# Library Management API

REST API untuk sistem manajemen perpustakaan yang dibangun menggunakan **NestJS**, **TypeScript**, **PostgreSQL**, dan **Prisma ORM**.

## Tech Stack

- **Backend Framework**: NestJS 12
- **Bahasa**: TypeScript (ESM / NodeNext)
- **Database**: PostgreSQL (`library_management`)
- **ORM**: Prisma ORM 6
- **Validasi**: `class-validator` & `class-transformer`
- **API Testing**: Postman Collection & Environment JSON
- **Unit Testing**: Vitest
- **Version Control**: Git

## Struktur Project

```text
├── postman/
│   ├── Library_Management_API.postman_collection.json
│   └── Library_Management_API.postman_environment.json
├── prisma/
│   └── schema.prisma              # Model Book, Member, Loan, LoanItem & relasi FK
├── src/
│   ├── books/                     # Manajemen buku (Controller, Service, DTO, Module)
│   ├── members/                   # Manajemen anggota (Controller, Service, DTO, Module)
│   ├── loans/                     # Peminjaman, pengembalian & perhitungan denda
│   ├── prisma/                    # PrismaService & PrismaModule
│   ├── common/                    # ResponseInterceptor, AllExceptionsFilter, Interfaces
│   ├── app.module.ts
│   └── main.ts
└── README.md
```

## Database Design

4 model utama dengan relasi foreign key:

1. **Book (`books`)**: `id`, `title`, `author`, `isbn` (unique), `publisher`, `stock`, `createdAt`, `updatedAt`
2. **Member (`members`)**: `id`, `name`, `email` (unique), `phone`, `address`, `createdAt`, `updatedAt`
3. **Loan (`loans`)**: `id`, `memberId` (FK -> `members`), `loanDate`, `dueDate`, `returnDate` (nullable), `status` (`BORROWED` | `RETURNED`), `totalFine`, `createdAt`, `updatedAt`
4. **LoanItem (`loan_items`)**: `id`, `loanId` (FK -> `loans`), `bookId` (FK -> `books`), `quantity`

## Konfigurasi Database

Project menggunakan satu database PostgreSQL bernama `library_management` dengan akun lokal `postgres` melalui variabel `DATABASE_URL` di file `.env`.

> Jangan pernah memasukkan file `.env` atau password database ke Git repository.

## Daftar 15 Endpoint API

### Books
| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `POST` | `/books` | Menambahkan buku baru |
| `GET` | `/books` | Melihat seluruh buku (mendukung `?search=`, `?title=`, `?author=`, `?inStock=true\|false`) |
| `GET` | `/books/:id` | Melihat detail & stok buku |
| `PATCH` | `/books/:id` | Mengubah data buku |
| `DELETE` | `/books/:id` | Menghapus buku (ditolak `409` jika masih dipinjam aktif) |

### Members
| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `POST` | `/members` | Mendaftarkan anggota baru |
| `GET` | `/members` | Melihat seluruh anggota (mendukung `?name=` / `?search=`) |
| `GET` | `/members/:id` | Melihat detail anggota |
| `PATCH` | `/members/:id` | Mengubah data anggota |
| `DELETE` | `/members/:id` | Menghapus anggota (ditolak `409` jika masih memiliki peminjaman aktif) |

### Loans
| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `POST` | `/loans` | Membuat transaksi peminjaman (1 atau beberapa buku, batas 7 hari, mengurangi stok atomik) |
| `GET` | `/loans` | Melihat seluruh peminjaman (mendukung `?status=BORROWED\|RETURNED`) |
| `GET` | `/loans/:id` | Melihat detail transaksi peminjaman |
| `GET` | `/loans/member/:memberId` | Melihat daftar peminjaman berdasarkan ID anggota |

### Returns
| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `POST` | `/loans/:id/return` | Memproses pengembalian, menambah stok kembali, menghitung denda Rp2.000/buku/hari |

## Business Logic Utama

- Stok buku tidak boleh negatif (`>= 0`).
- Buku dengan stok `0` atau tidak mencukupi ditolak (`409 Conflict`).
- Anggota harus terdaftar untuk meminjam (`404 Not Found` jika tidak ada).
- Jumlah pinjam per item harus `> 0` (`400 Bad Request`).
- Mendukung peminjaman multi-buku dalam satu transaksi dengan batas waktu **7 hari**.
- Transaksi peminjaman dan pengembalian menggunakan `prisma.$transaction` disertai row locking (`SELECT ... FOR UPDATE`) dan atomic conditional update untuk mencegah race condition / stok negatif.
- Transaksi yang sudah berstatus `RETURNED` tidak dapat dikembalikan ulang (`409 Conflict`).
- Buku atau anggota yang masih memiliki peminjaman berstatus `BORROWED` tidak dapat dihapus (`409 Conflict`).
- Perhitungan denda otomatis: `Rp2.000 × jumlah buku × hari keterlambatan` (`Rp0` jika tepat waktu).

## Cara Menjalankan Project

1. Buat file `.env` di root project dengan variabel `PORT=3000` dan `DATABASE_URL` yang mengarah ke database PostgreSQL lokal `library_management` (akun `postgres`).
2. Pastikan database `library_management` sudah tersedia di PostgreSQL.
3. Instal dependency, generate Prisma Client, dan jalankan migrasi:
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   ```
4. Jalankan server:
   ```bash
   npm run build
   npm run start:dev
   ```
5. Jalankan unit test:
   ```bash
   npm test
   ```

## Pengujian dengan Postman

1. Impor kedua file berikut ke aplikasi Postman:
   - `postman/Library_Management_API.postman_collection.json`
   - `postman/Library_Management_API.postman_environment.json`
2. Pilih environment **Library Management API - Local**.
3. Jalankan seluruh request secara berurutan melalui **Collection Runner** (ID buku, anggota, dan transaksi akan otomatis disimpan ke environment variable dan dipakai pada request berikutnya).

## Git Share-Context & Kolaborasi

Repository ini disiapkan untuk menjaga konteks pengembangan dan memudahkan kolaborasi:

- **Keamanan Kredensial**: File `.env`, seluruh varian `.env.*`, file kunci (`*.pem`, `*.key`), dan file rahasia lainnya diabaikan melalui `.gitignore`. Jangan pernah melakukan commit kredensial, password database, atau API key.
- **Konfigurasi Awal Setelah Clone**:
  1. Buat file `.env` secara lokal berisi `PORT=3000` dan `DATABASE_URL` sesuai PostgreSQL lokal Anda.
  2. Jalankan `npm install`, `npx prisma generate`, dan `npx prisma migrate dev`.
- **Konsistensi File**: `.gitattributes` menetapkan line ending `LF` secara konsisten lintas sistem operasi.
- **Ringkasan Keputusan Teknis**:
  - Backend modular NestJS 12 (ESM / NodeNext) dengan validasi `class-validator` & format response seragam (`ResponseInterceptor` & `AllExceptionsFilter`).
  - Database PostgreSQL `library_management` dengan 4 model Prisma (`Book`, `Member`, `Loan`, `LoanItem`) dan migrasi awal `init`.
  - Proteksi transaksi peminjaman/pengembalian menggunakan `Prisma.$transaction`, row locking (`SELECT ... FOR UPDATE`), dan update stok atomik.


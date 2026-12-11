import { USER_ROLES } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import {
  ExpectedUpdatedAt,
  IsoDateTime,
  List,
  NullableDateTime,
  tEnum,
  Uuid,
} from '../../lib/schema.ts'

export const UserRole = tEnum(USER_ROLES, 'owner (semua akses) atau cashier (kasir & dapur)')

const Password = t.String({
  minLength: 8,
  maxLength: 72,
  description: 'Minimal 8 karakter (maks 72, batas bcrypt)',
})

export const User = t.Object({
  id: Uuid(),
  username: t.String({ examples: ['kasir1'] }),
  fullName: t.String({ examples: ['Kasir Satu'] }),
  role: UserRole,
  active: t.Boolean(),
  deactivatedAt: NullableDateTime,
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
})

export const LoginInput = t.Object({
  username: t.String({ minLength: 3, maxLength: 30, examples: ['owner'] }),
  password: t.String({ minLength: 1, maxLength: 72, examples: ['kating123'] }),
})

export const LoginResult = t.Object({
  token: t.String({ description: 'Kirim sebagai `Authorization: Bearer <token>`' }),
  expiresAt: IsoDateTime,
  user: User,
})

export const ChangePasswordInput = t.Object({
  currentPassword: t.String({ minLength: 1, maxLength: 72 }),
  newPassword: Password,
})

export const UserCreate = t.Object({
  username: t.String({
    pattern: '^[a-z0-9_.]{3,30}$',
    description: 'Huruf kecil, angka, titik, garis bawah (3–30)',
    examples: ['kasir3'],
  }),
  fullName: t.String({ minLength: 1, maxLength: 80 }),
  password: Password,
  role: UserRole,
})

export const UserUpdate = t.Object({
  fullName: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
  role: t.Optional(UserRole),
  active: t.Optional(t.Boolean()),
  password: t.Optional(Password),
  expectedUpdatedAt: t.Optional(ExpectedUpdatedAt),
})

export const authModel = new Elysia({ name: 'model.auth' }).model({
  User,
  UserList: List(User),
  LoginInput,
  LoginResult,
  UserCreate,
  UserUpdate,
})

export type UserDto = typeof User.static

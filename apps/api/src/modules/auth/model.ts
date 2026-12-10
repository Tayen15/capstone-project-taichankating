import { USER_ROLES } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { IsoDateTime, tEnum } from '../../lib/schema.ts'

export const UserRole = tEnum(USER_ROLES, 'Role pengguna internal')

export const AuthUser = t.Object({
  id: t.String({ format: 'uuid' }),
  username: t.String({ examples: ['owner'] }),
  fullName: t.String({ examples: ['Owner Taichan Kating'] }),
  role: UserRole,
})

export const LoginInput = t.Object({
  username: t.String({ minLength: 1, maxLength: 30, examples: ['owner'] }),
  password: t.String({ minLength: 1, maxLength: 100 }),
})

export const LoginResponse = t.Object({
  token: t.String(),
  expiresAt: IsoDateTime,
  user: AuthUser,
})

export const LogoutResponse = t.Object({
  ok: t.Boolean(),
})

export const User = t.Object({
  id: t.String({ format: 'uuid' }),
  username: t.String(),
  fullName: t.String(),
  role: UserRole,
  isActive: t.Boolean(),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
})

export const UserCreate = t.Object({
  username: t.String({
    minLength: 3,
    maxLength: 30,
    pattern: '^[a-z0-9_.]{3,30}$',
    examples: ['kasir3'],
  }),
  fullName: t.String({ minLength: 1, maxLength: 80 }),
  password: t.String({ minLength: 8, maxLength: 100 }),
  role: UserRole,
})

export const UserUpdate = t.Object({
  fullName: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
  password: t.Optional(t.String({ minLength: 8, maxLength: 100 })),
  role: t.Optional(UserRole),
  isActive: t.Optional(t.Boolean()),
})

export const authModel = new Elysia({ name: 'model.auth' }).model({
  LoginInput,
  LoginResponse,
  LogoutResponse,
  AuthUser,
  User,
  UserList: t.Array(User),
  UserCreate,
  UserUpdate,
})

export type LoginInputDto = typeof LoginInput.static
export type UserDto = typeof User.static
export type UserCreateInput = typeof UserCreate.static
export type UserUpdateInput = typeof UserUpdate.static

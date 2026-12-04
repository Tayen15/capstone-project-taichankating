import { MENU_CATEGORIES } from '@taichan/shared'
import { Elysia, t } from 'elysia'
import { Rupiah, tEnum } from '../../lib/schema.ts'

export const MenuCategory = tEnum(MENU_CATEGORIES)

export const Menu = t.Object({
  id: t.String({ examples: ['M04'] }),
  name: t.String({ examples: ['Taichan Crispy'] }),
  category: MenuCategory,
  price: Rupiah,
  isActive: t.Boolean(),
})

export const MenuListQuery = t.Object({
  category: t.Optional(MenuCategory),
  includeInactive: t.Optional(t.Boolean({ default: false })),
})

export const MenuCreate = t.Object({
  id: t.String({ pattern: '^M\\d{2,3}$', examples: ['M14'] }),
  name: t.String({ minLength: 2, maxLength: 80 }),
  category: MenuCategory,
  price: t.Integer({ minimum: 0, maximum: 10_000_000 }),
  isActive: t.Optional(t.Boolean({ default: true })),
})

export const MenuUpdate = t.Partial(t.Omit(MenuCreate, ['id']))

export const menuModel = new Elysia({ name: 'model.menu' }).model({
  Menu,
  MenuList: t.Array(Menu),
  MenuCreate,
  MenuUpdate,
})

export type MenuDto = typeof Menu.static

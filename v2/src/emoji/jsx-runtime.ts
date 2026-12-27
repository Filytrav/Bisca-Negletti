// Runtime JSX del progetto (vedi vite.config.ts): quello di React, più le emoji disegnate.
import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from 'react/jsx-runtime'
import { drawChildren } from './children'

export { Fragment }
export const jsx: typeof reactJsx = (type, props, key) => reactJsx(type, drawChildren(type, props as never), key)
export const jsxs: typeof reactJsxs = (type, props, key) => reactJsxs(type, drawChildren(type, props as never), key)

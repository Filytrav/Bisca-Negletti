import { Fragment, jsxDEV as reactJsxDEV } from 'react/jsx-dev-runtime'
import { drawChildren } from './children'

export { Fragment }
export const jsxDEV: typeof reactJsxDEV = (type, props, ...rest) => reactJsxDEV(type, drawChildren(type, props as never), ...rest)

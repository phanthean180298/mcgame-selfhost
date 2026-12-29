/** Numbers as the original writes them: no marks between the thousands and a point before the decimals. */
export const plainNumber = (digits = 3): Intl.NumberFormat => new Intl.NumberFormat("en-US", { useGrouping: false, maximumFractionDigits: digits });
export const number = plainNumber();

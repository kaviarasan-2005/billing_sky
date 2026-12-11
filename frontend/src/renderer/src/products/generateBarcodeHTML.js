export const generateTSPL = (products) => {
  let tspl = `
SIZE 101.5 mm, 25 mm
DIRECTION 0,0
REFERENCE 0,0
OFFSET 0 mm
SET PEEL OFF OFF
SET CUTTER OFF
SET PARTIAL_CUTTER OFF
SET TEAR ON
CODEPAGE 1252
`

  // Ensure even count (2 per row)
  const list =
    products.length % 2 === 0
      ? products
      : [...products, { brand: "", product_name: "", price: "", code: "" }]

  for (let i = 0; i < list.length; i += 2) {
    const left = list[i]
    const right = list[i + 1]

    tspl += `
CLS

ERASE 547,137,132,41
TEXT 678,177,"ROMAN.TTF",180,1,12,"${right.brand || ""}"
REVERSE 547,137,132,41
TEXT 667,135,"ROMAN.TTF",180,1,8,"${right.product_name || ""}"
TEXT 774,103,"ROMAN.TTF",180,1,8,"RS:"
TEXT 730,103,"ROMAN.TTF",180,1,8,"${right.price || ""}"
TEXT 520,103,"ROMAN.TTF",180,1,8,"${right.code || ""}"
BARCODE 727,68,"128M",60,0,180,2,4,"!104${right.code || ""}"

ERASE 147,137,132,41
TEXT 278,177,"ROMAN.TTF",180,1,12,"${left.brand || ""}"
REVERSE 147,137,132,41
TEXT 267,135,"ROMAN.TTF",180,1,8,"${left.product_name || ""}"
TEXT 374,103,"ROMAN.TTF",180,1,8,"RS:"
TEXT 330,103,"ROMAN.TTF",180,1,8,"${left.price || ""}"
TEXT 120,103,"ROMAN.TTF",180,1,8,"${left.code || ""}"
BARCODE 327,68,"128M",60,0,180,2,4,"!104${left.code || ""}"

PRINT 1,1
`
  }

  return tspl
}
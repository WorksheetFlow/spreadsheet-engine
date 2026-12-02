export const supplierHeader = ['supplier', 'invoice', 'amount'];
export const supplierRows = [
  ['North, Inc.', '0012', '42.00'],
  ['南方商贸', '0007', '0'],
  ['East "Depot"', '0008', ''],
];
export const expectedRows = [supplierHeader, ...supplierRows];
export const inputRows = [
  supplierHeader,
  ...supplierRows.flatMap((row, index) => (index === 0 ? [row] : [['', '', ''], row])),
];
export const expectedRemovedRows = 2;

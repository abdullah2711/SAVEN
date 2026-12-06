// Durable WIP subledger records. Kept in a small data module so the inventory
// valuation engine and the WIP workspace share one authoritative array rather
// than importing the presentation layer or maintaining parallel copies.
export const PROJECT_COSTS = [];
export const PROJECT_WIP_RELEASES = [];

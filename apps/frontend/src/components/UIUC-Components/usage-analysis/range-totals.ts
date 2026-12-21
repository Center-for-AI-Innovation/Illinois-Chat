/**
 * People, Messages, Engagement and Models used only have all-time data until
 * the range filters land on getProjectStats and getModelUsageCounts. While
 * this is false the page requests them without a range and hides the People
 * and Messages deltas.
 */
export const RANGE_TOTALS_ENABLED = false

export function formatCapacity(capacityGb: number): string {
  if (capacityGb >= 1000 && capacityGb % 1000 === 0) {
    return `${capacityGb / 1000} TB`;
  }
  return `${capacityGb} GB`;
}

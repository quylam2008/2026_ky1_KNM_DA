/** Lấy tên miền từ thứ người dùng gõ: "https://www.youtube.com/watch" thành "youtube.com". */
export function normalizeDomain(input: string) {
  const host = input.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#:\s]/)[0].replace(/^(www|m)\./, '')
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : ''
}

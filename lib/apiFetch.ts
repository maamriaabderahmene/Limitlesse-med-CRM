/**
 * Robust API fetch utility with proper error handling
 */
export async function apiFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const text = await res.text();

  // Handle empty responses
  if (!text) {
    if (!res.ok) throw new Error('Request failed with empty response');
    return { data: null };
  }

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON response: ${text.substring(0, 100)}`);
  }

  if (!res.ok) throw new Error(json.error?.message || 'Request failed');
  return json;
}

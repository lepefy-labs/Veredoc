const endpoint = "/api/cms/guide";
export async function request<T>(query: string, body?: object): Promise<T> {
  const res = await fetch(
    endpoint + query,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-veredoc-editor": "1" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Operazione non riuscita.");
  return data;
}

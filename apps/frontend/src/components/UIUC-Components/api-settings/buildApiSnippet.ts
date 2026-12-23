export type SnippetLanguage = 'curl' | 'python' | 'node'

export const SNIPPET_LANGUAGES: { value: SnippetLanguage; label: string }[] = [
  { value: 'curl', label: 'cURL' },
  { value: 'python', label: 'Python' },
  { value: 'node', label: 'Node.js' },
]

export const MODEL_PLACEHOLDER = 'SELECT-A-MODEL'
export const API_KEY_PLACEHOLDER = 'YOUR-API-KEY'

export interface SnippetOptions {
  model: string
  systemPrompt: string
  userQuery: string
  temperature: number
  retrievalOnly: boolean
  stream: boolean
  courseName: string
  topN: number
  baseUrl: string
}

/** Escape a string for embedding inside a JSON/Python/JS double-quoted string. */
const escapeForJson = (s: string) => JSON.stringify(s).slice(1, -1)
/** Escape apostrophes for a single-quoted shell string. */
const escapeForSingleQuotedShell = (s: string) => s.replace(/'/g, `'"'"'`)

type Literal = 'bool' | 'number' | 'string'
interface Field {
  key: string
  value: string | number | boolean
  type: Literal
}

// Request fields in order. With Retrieval Only on, the API returns the
// contexts before any model call, so `temperature` and `stream` are left out.
function buildFields(o: SnippetOptions): Field[] {
  const fields: Field[] = [
    { key: 'api_key', value: API_KEY_PLACEHOLDER, type: 'string' },
    { key: 'course_name', value: o.courseName, type: 'string' },
    { key: 'top_n', value: o.topN, type: 'number' },
  ]
  if (!o.retrievalOnly) {
    fields.push(
      { key: 'stream', value: o.stream, type: 'bool' },
      {
        key: 'temperature',
        value: Number(o.temperature.toFixed(1)),
        type: 'number',
      },
    )
  }
  fields.push({ key: 'retrieval_only', value: o.retrievalOnly, type: 'bool' })
  return fields
}

function literal(
  f: Field,
  lang: SnippetLanguage,
  esc: (s: string) => string,
): string {
  if (f.type === 'bool') {
    const v = f.value as boolean
    return lang === 'python' ? (v ? 'True' : 'False') : String(v)
  }
  if (f.type === 'number') {
    const n = f.value as number
    return Number.isInteger(n) && f.key === 'temperature'
      ? n.toFixed(1)
      : String(n)
  }
  return `"${esc(String(f.value))}"`
}

function body(
  o: SnippetOptions,
  lang: SnippetLanguage,
  indent: string,
  esc: (s: string) => string,
): string {
  const model = o.model || MODEL_PLACEHOLDER
  const i2 = indent + '  '
  const i3 = i2 + '  '
  const lines = [
    `${i2}"model": "${esc(model)}",`,
    `${i2}"messages": [`,
    `${i3}{`,
    `${i3}  "role": "system",`,
    `${i3}  "content": "${esc(o.systemPrompt)}"`,
    `${i3}},`,
    `${i3}{`,
    `${i3}  "role": "user",`,
    `${i3}  "content": "${esc(o.userQuery)}"`,
    `${i3}}`,
    `${i2}],`,
  ]
  const fields = buildFields(o).map(
    (f, idx, all) =>
      `${i2}"${f.key}": ${literal(f, lang, esc)}${idx < all.length - 1 ? ',' : ''}`,
  )
  return [...lines, ...fields].join('\n')
}

export function buildApiSnippet(
  language: SnippetLanguage,
  o: SnippetOptions,
): string {
  const url = `${o.baseUrl}/api/chat-api/chat`
  // The streamed response only exists when the request asks for a stream.
  const streaming = !o.retrievalOnly && o.stream

  if (language === 'curl') {
    const esc = (s: string) => escapeForSingleQuotedShell(escapeForJson(s))
    return `curl -X POST ${url} \\
  -H "Content-Type: application/json" \\
  -d '{
${body(o, 'curl', '  ', esc)}
  }'`
  }

  if (language === 'python') {
    const reader = streaming
      ? `response.encoding = 'utf-8'
for chunk in response.iter_content(chunk_size=None, decode_unicode=True):
    print(chunk, end='', flush=True)`
      : o.retrievalOnly
        ? `# The matching document chunks
print(response.json().get('contexts'))`
        : `# Print just the message
print(response.json().get('message'))

# Optionally print contexts
# print(response.json().get('contexts'))`
    return `import requests

url = "${url}"
headers = {
  'Content-Type': 'application/json'
}
data = {
${body(o, 'python', '', escapeForJson)}
}

response = requests.post(url, headers=headers, json=data${streaming ? ', stream=True' : ''})
${reader}`
  }

  const reader = streaming
    ? `.then(async (response) => {
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    process.stdout.write(decoder.decode(chunk, { stream: true }));
  }
})`
    : o.retrievalOnly
      ? `.then(response => response.json())
.then(data => {
  // The matching document chunks
  console.log(data.contexts);
})`
      : `.then(response => response.json())
.then(data => {
  // Print just the message
  console.log(data.message);

  // Optionally print contexts
  // console.log(data.contexts);
})`
  return `const data = {
${body(o, 'node', '', escapeForJson)}
};

fetch('${url}', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(data)
})
${reader}
.catch(error => {
  console.error('Error:', error);
});`
}

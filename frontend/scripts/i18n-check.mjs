// Liste les textes de l'interface qui n'ont pas encore de traduction (anglais ou arabe).
//   npm run i18n:check
// Les textes sont ceux passés à t('…'), tn(…, '…', '…') et les libellés des objets translated({…}).
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const root = path.resolve(import.meta.dirname, '../src')
const files = []
const walk = (dir) => {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name)
    if (f.isDirectory()) { if (f.name !== 'locales') walk(p) }
    else if (/\.tsx?$/.test(f.name)) files.push(p)
  }
}
walk(root)

const keys = new Set()
const literals = (n, out) => {
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text)
  else if (ts.isConditionalExpression(n)) { literals(n.whenTrue, out); literals(n.whenFalse, out) }
  else if (ts.isParenthesizedExpression(n)) literals(n.expression, out)
}
const values = (n, out) => {
  if (ts.isObjectLiteralExpression(n)) n.properties.forEach((p) => ts.isPropertyAssignment(p) && values(p.initializer, out))
  else if (ts.isArrayLiteralExpression(n)) n.elements.forEach((e) => values(e, out))
  else if (ts.isAsExpression(n) || ts.isParenthesizedExpression(n)) values(n.expression, out)
  else if (ts.isStringLiteral(n)) out.push(n.text)
}
const isText = (s) => /[a-zà-ÿ]/.test(s) && !/^[a-z][a-zA-Z0-9]*$/.test(s) && !/^[A-Z_:]+$/.test(s)
for (const file of files) {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const visit = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const out = []
      if (n.expression.text === 't' && n.arguments[0]) literals(n.arguments[0], out)
      if (n.expression.text === 'tn') n.arguments.slice(1, 3).forEach((a) => literals(a, out))
      if (n.expression.text === 'translated' && n.arguments[0]) values(n.arguments[0], out)
      out.filter(isText).forEach((k) => keys.add(k))
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
}

let missing = 0
for (const lang of ['en', 'ar']) {
  const text = fs.readFileSync(path.join(root, 'locales', `${lang}.ts`), 'utf8')
  const known = new Set([...text.matchAll(/^\s*("(?:[^"\\]|\\.)*"):/gm)].map((m) => JSON.parse(m[1])))
  const absent = [...keys].filter((k) => !known.has(k))
  missing += absent.length
  console.log(`${lang} : ${keys.size - absent.length}/${keys.size} textes traduits`)
  absent.forEach((k) => console.log(`  - ${JSON.stringify(k)}`))
}
process.exitCode = 0
void missing

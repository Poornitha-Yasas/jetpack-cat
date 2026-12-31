"use client"

import * as React from "react"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"

interface Block {
  type:
    | "code"
    | "heading"
    | "paragraph"
    | "ul"
    | "ol"
    | "blockquote"
    | "table"
    | "hr"
  language?: string
  content?: string
  level?: number
  items?: string[]
  headers?: string[]
  rows?: string[][]
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n")
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    const fenceMatch = line.match(/^```([\w-+#.]*)\s*$/)
    if (fenceMatch) {
      const language = fenceMatch[1] || "text"
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length && lines[i].match(/^```\s*$/)) {
        i++
      }
      blocks.push({ type: "code", language, content: codeLines.join("\n") })
      continue
    }

    if (!line.trim()) {
      i++
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push({ type: "hr" })
      i++
      continue
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/)
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        content: headingMatch[2],
      })
      i++
      continue
    }

    if (line.trimStart().startsWith(">")) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        quoteLines.push(lines[i].trimStart().replace(/^>\s?/, ""))
        i++
      }
      blocks.push({ type: "blockquote", content: quoteLines.join(" ") })
      continue
    }

    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]+\s*$/.test(lines[i + 1])
    ) {
      const splitRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim())

      const headers = splitRow(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitRow(lines[i]))
        i++
      }
      blocks.push({ type: "table", headers, rows })
      continue
    }

    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""))
        i++
      }
      blocks.push({ type: "ul", items })
      continue
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""))
        i++
      }
      blocks.push({ type: "ol", items })
      continue
    }

    const paraLines: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].match(/^```/) &&
      !lines[i].match(/^#{1,4}\s+/) &&
      !lines[i].trimStart().startsWith(">") &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i])
      i++
    }
    blocks.push({ type: "paragraph", content: paraLines.join(" ") })
  }

  return blocks
}

const INLINE_PATTERN =
  /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  INLINE_PATTERN.lastIndex = 0
  let partIdx = 0

  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const token = match[0]
    const key = `${keyPrefix}-${partIdx++}`

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          translate="no"
          className="rounded-md border border-amber-300/20 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[0.86em] text-amber-100"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#FFF8EB]">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic text-[#E8DFD1]">
          {token.slice(1, -1)}
        </em>
      )
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/)
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-300 underline decoration-amber-400/50 underline-offset-4 transition-colors hover:text-amber-200 hover:decoration-amber-300"
          >
            {linkMatch[1]}
          </a>
        )
      } else {
        nodes.push(token)
      }
    }

    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes
}

export const MessageMarkdown = React.memo(function MessageMarkdown({
  content,
}: {
  content: string
}) {
  const blocks = React.useMemo(() => parseBlocks(content), [content])

  return (
    <div className="flex min-w-0 flex-col gap-2.5 text-[14.5px] leading-[1.68] text-foreground">
      {blocks.map((block, idx) => {
        const key = `b-${idx}`
        switch (block.type) {
          case "code":
            return (
              <CodeBlock
                key={key}
                className="my-1 rounded-xl border-amber-200/14 bg-[#100E14]"
              >
                <CodeBlockHeader className="border-b border-white/[0.08] py-2 pt-2">
                  <CodeBlockTitle className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    {block.language || "code"}
                  </CodeBlockTitle>
                  <CodeBlockActions>
                    <CodeBlockCopyButton value={block.content ?? ""} />
                  </CodeBlockActions>
                </CodeBlockHeader>
                <CodeBlockContent className="cat-scroll max-h-96 px-3.5 py-3 font-mono text-[13px] leading-relaxed">
                  {block.content ?? ""}
                </CodeBlockContent>
              </CodeBlock>
            )
          case "heading": {
            const text = renderInline(block.content ?? "", key)
            if (block.level === 1 || block.level === 2) {
              return (
                <h3
                  key={key}
                  className="font-heading mt-1 text-base font-semibold tracking-tight text-[#FFF8EB]"
                >
                  {text}
                </h3>
              )
            }
            return (
              <h4
                key={key}
                className="font-heading mt-1 text-[15px] font-semibold tracking-tight text-[#F9EEDB]"
              >
                {text}
              </h4>
            )
          }
          case "ul":
            return (
              <ul
                key={key}
                className="flex list-disc flex-col gap-1.5 pl-5 marker:text-primary"
              >
                {(block.items ?? []).map((item, itemIdx) => (
                  <li key={`${key}-li-${itemIdx}`}>
                    {renderInline(item, `${key}-li-${itemIdx}`)}
                  </li>
                ))}
              </ul>
            )
          case "ol":
            return (
              <ol
                key={key}
                className="flex list-decimal flex-col gap-1.5 pl-5 marker:font-mono marker:text-xs marker:text-primary"
              >
                {(block.items ?? []).map((item, itemIdx) => (
                  <li key={`${key}-ol-${itemIdx}`}>
                    {renderInline(item, `${key}-ol-${itemIdx}`)}
                  </li>
                ))}
              </ol>
            )
          case "blockquote":
            return (
              <blockquote
                key={key}
                className="rounded-r-lg border-l-2 border-primary/75 bg-amber-400/[0.07] py-2 pr-3 pl-3.5 text-[13.5px] text-[#E9DFCE]"
              >
                {renderInline(block.content ?? "", key)}
              </blockquote>
            )
          case "table":
            return (
              <div
                key={key}
                className="cat-scroll my-1 overflow-x-auto rounded-xl border border-amber-200/14 bg-[#100E14]"
              >
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="border-b border-white/10 bg-amber-400/[0.07] text-xs font-medium text-amber-100">
                    <tr>
                      {(block.headers ?? []).map((head, hIdx) => (
                        <th key={`${key}-th-${hIdx}`} className="px-3.5 py-2.5">
                          {renderInline(head, `${key}-th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {(block.rows ?? []).map((row, rIdx) => (
                      <tr key={`${key}-tr-${rIdx}`}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={`${key}-td-${rIdx}-${cIdx}`}
                            className="px-3.5 py-2.5 text-[#ECE4D8]"
                          >
                            {renderInline(cell, `${key}-td-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case "hr":
            return <hr key={key} className="my-1 border-white/10" />
          default:
            return (
              <p key={key} className="wrap-break-word">
                {renderInline(block.content ?? "", key)}
              </p>
            )
        }
      })}
    </div>
  )
})

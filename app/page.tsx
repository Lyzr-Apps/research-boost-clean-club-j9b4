'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { FiSearch, FiClock, FiSettings, FiMail, FiMessageSquare, FiSend, FiChevronDown, FiChevronUp, FiCopy, FiCheck, FiX, FiBookOpen, FiFileText, FiAlignLeft, FiList, FiHelpCircle, FiExternalLink, FiArrowLeft, FiFilter, FiLayers, FiZap, FiBook, FiEdit3, FiCheckCircle, FiAlertCircle } from 'react-icons/fi'

// ── Agent IDs ──────────────────────────────────────────────────────
const RESEARCH_COORDINATOR_ID = '6999cea7b6d5f732116819d4'
const GMAIL_AGENT_ID = '6999cea7f7ce79af9b52a60b'
const TEAMS_AGENT_ID = '6999cea85c18d73bd81b8c1d'

// ── Interfaces ─────────────────────────────────────────────────────
interface Paper {
  title: string
  authors: string
  abstract_summary: string
  relevance_score: number
  arxiv_url: string
}

interface KeyInsight {
  insight: string
  theme: string
  confidence: string
  source_papers: string
}

interface ComparativeAnalysis {
  agreements: string
  disagreements: string
  gaps: string
}

interface Citation {
  full_citation: string
  in_text_citation: string
  paper_title: string
}

interface ResearchResult {
  research_summary: string
  papers: Paper[]
  key_insights: KeyInsight[]
  comparative_analysis: ComparativeAnalysis
  literature_review: string
  citations: Citation[]
  research_answer: string
  total_papers_found: number
}

interface Session {
  id: string
  query: string
  date: string
  paperCount: number
  deliverables: string[]
  results: ResearchResult
  citationFormat: string
  depth: string
}

// ── Helper: Parse Agent Response ───────────────────────────────────
function parseAgentResponse(result: any): any {
  if (!result || !result.success) return null

  let data = result.response?.result

  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { /* keep as string */ }
  }

  if ((!data || (typeof data === 'object' && Object.keys(data).length === 0)) && result.response?.message) {
    try { data = JSON.parse(result.response.message) } catch { data = { text: result.response.message } }
  }

  if (data?.result && typeof data.result === 'object') {
    data = data.result
  }

  return data
}

// ── Markdown Renderer ──────────────────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-serif font-semibold text-sm mt-3 mb-1 text-[hsl(0,0%,8%)]">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-serif font-semibold text-base mt-3 mb-1 text-[hsl(0,0%,8%)]">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-serif font-bold text-lg mt-4 mb-2 text-[hsl(0,0%,8%)]">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm leading-[1.7] text-[hsl(0,0%,25%)]">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm leading-[1.7] text-[hsl(0,0%,25%)]">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-[1.7] text-[hsl(0,0%,25%)]">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ── Sample Data ────────────────────────────────────────────────────
const SAMPLE_RESEARCH: ResearchResult = {
  research_summary: '## Research Summary: Transformer Architectures in NLP\n\nThis research examines recent advances in transformer-based architectures for natural language processing tasks. The analysis covers **12 papers** published between 2023-2024, focusing on efficiency improvements, novel attention mechanisms, and multi-modal extensions.\n\nKey findings indicate a strong trend toward **sparse attention patterns** that reduce computational complexity from O(n^2) to O(n log n), while maintaining or improving benchmark performance across standard NLP tasks.',
  papers: [
    { title: 'Efficient Transformers: A Survey', authors: 'Tay, Y., Dehghani, M., Bahri, D., Metzler, D.', abstract_summary: 'A comprehensive survey categorizing efficient transformer variants by their approach to reducing the quadratic complexity of self-attention, including sparse, linear, and low-rank methods.', relevance_score: 0.95, arxiv_url: 'https://arxiv.org/abs/2009.06732' },
    { title: 'FlashAttention: Fast and Memory-Efficient Exact Attention', authors: 'Dao, T., Fu, D.Y., Ermon, S., Rudra, A., Re, C.', abstract_summary: 'Proposes an IO-aware exact attention algorithm that uses tiling to reduce memory reads/writes, achieving 2-4x wall-clock speedup on common sequence lengths with no approximation.', relevance_score: 0.92, arxiv_url: 'https://arxiv.org/abs/2205.14135' },
    { title: 'Scaling Language Models: Methods, Analysis & Insights from Training Gopher', authors: 'Rae, J.W., Borgeaud, S., Cai, T., et al.', abstract_summary: 'Analyzes the scaling behavior of large language models up to 280B parameters, providing insights into compute-optimal training and emergent capabilities across diverse benchmarks.', relevance_score: 0.88, arxiv_url: 'https://arxiv.org/abs/2112.11446' },
    { title: 'Mixture of Experts Meets Instruction Tuning', authors: 'Shen, S., Hou, L., Zhou, Y., et al.', abstract_summary: 'Investigates how Mixture-of-Experts (MoE) models benefit from instruction tuning, showing that MoE models achieve stronger generalization with fewer active parameters.', relevance_score: 0.85, arxiv_url: 'https://arxiv.org/abs/2305.14705' },
  ],
  key_insights: [
    { insight: 'Sparse attention patterns consistently reduce compute costs by 40-60% while maintaining 95%+ accuracy on standard benchmarks like GLUE and SuperGLUE.', theme: 'Efficiency', confidence: 'High', source_papers: 'Efficient Transformers, FlashAttention' },
    { insight: 'MoE architectures represent a paradigm shift where only a fraction of parameters are active per token, enabling models with trillion-parameter capacity at manageable inference costs.', theme: 'Architecture Innovation', confidence: 'High', source_papers: 'Mixture of Experts Meets Instruction Tuning, Scaling Language Models' },
    { insight: 'IO-aware algorithms (like FlashAttention) challenge the assumption that algorithmic improvements must come from mathematical reformulation -- hardware-aware optimization is equally impactful.', theme: 'Hardware-Software Co-design', confidence: 'Medium', source_papers: 'FlashAttention' },
  ],
  comparative_analysis: {
    agreements: 'All reviewed papers agree that the quadratic complexity of standard self-attention is the primary bottleneck for scaling transformers to longer sequences. There is broad consensus that some form of sparsity or approximation is necessary for practical deployment at scale.',
    disagreements: 'Papers diverge on whether approximate attention methods introduce meaningful accuracy degradation. FlashAttention argues exact attention can be made efficient through hardware optimization, while sparse attention proponents favor algorithmic approximations.',
    gaps: 'Limited research exists on combining MoE architectures with efficient attention mechanisms. Additionally, most efficiency benchmarks focus on English-language tasks, leaving multilingual performance under-explored.',
  },
  literature_review: '## Literature Review: Transformer Efficiency in NLP\n\n### Introduction\nThe transformer architecture has become the dominant paradigm in natural language processing since its introduction by Vaswani et al. (2017). However, the quadratic complexity of self-attention with respect to sequence length poses significant challenges for scaling to longer documents and real-time applications.\n\n### Efficiency Approaches\nRecent work has explored multiple strategies for reducing transformer complexity. **Sparse attention** methods (Tay et al., 2020) restrict the attention pattern to a subset of token pairs, achieving sub-quadratic complexity. **Linear attention** approaches replace the softmax kernel with alternative kernels that permit decomposition into linear operations.\n\n### Hardware-Aware Optimization\nDao et al. (2022) demonstrated that significant speedups can be achieved without approximation by optimizing memory access patterns. Their FlashAttention algorithm achieves 2-4x speedup by minimizing HBM reads/writes through a tiling strategy.\n\n### Scaling Laws and Emergent Capabilities\nRae et al. (2021) provided comprehensive analysis of how model capabilities scale with parameters, showing logarithmic improvement on most benchmarks but step-function emergence of certain capabilities like multi-step reasoning.\n\n### Conclusion\nThe field is converging on a multi-pronged approach combining algorithmic efficiency, hardware optimization, and conditional computation (MoE) to enable practical deployment of ever-larger language models.',
  citations: [
    { full_citation: 'Tay, Y., Dehghani, M., Bahri, D., & Metzler, D. (2022). Efficient Transformers: A Survey. ACM Computing Surveys, 55(6), 1-28.', in_text_citation: '(Tay et al., 2022)', paper_title: 'Efficient Transformers: A Survey' },
    { full_citation: 'Dao, T., Fu, D.Y., Ermon, S., Rudra, A., & Re, C. (2022). FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness. NeurIPS 2022.', in_text_citation: '(Dao et al., 2022)', paper_title: 'FlashAttention' },
    { full_citation: 'Rae, J.W., Borgeaud, S., Cai, T., et al. (2021). Scaling Language Models: Methods, Analysis & Insights from Training Gopher. arXiv preprint arXiv:2112.11446.', in_text_citation: '(Rae et al., 2021)', paper_title: 'Scaling Language Models' },
    { full_citation: 'Shen, S., Hou, L., Zhou, Y., et al. (2023). Mixture of Experts Meets Instruction Tuning. arXiv preprint arXiv:2305.14705.', in_text_citation: '(Shen et al., 2023)', paper_title: 'Mixture of Experts Meets Instruction Tuning' },
  ],
  research_answer: 'Based on the analyzed literature, transformer architectures in NLP are evolving along three primary axes: (1) algorithmic efficiency through sparse and linear attention mechanisms, (2) hardware-aware optimization that achieves speedups without approximation trade-offs, and (3) conditional computation via Mixture-of-Experts that scales model capacity while controlling inference cost. The most promising direction appears to be the combination of these approaches, though this intersection remains under-explored in current research.',
  total_papers_found: 12,
}

const SAMPLE_SESSIONS: Session[] = [
  {
    id: 'sample-1',
    query: 'Transformer architectures in NLP',
    date: '2025-02-20',
    paperCount: 12,
    deliverables: ['Summaries', 'Comparative Analysis', 'Literature Review', 'Citations', 'Q&A'],
    results: SAMPLE_RESEARCH,
    citationFormat: 'APA',
    depth: 'Deep',
  },
  {
    id: 'sample-2',
    query: 'Reinforcement learning from human feedback',
    date: '2025-02-18',
    paperCount: 8,
    deliverables: ['Summaries', 'Citations'],
    results: SAMPLE_RESEARCH,
    citationFormat: 'APA',
    depth: 'Standard',
  },
]

// ── Loading Steps ──────────────────────────────────────────────────
const LOADING_STEPS = [
  { label: 'Searching papers...', icon: FiSearch },
  { label: 'Analyzing findings...', icon: FiBookOpen },
  { label: 'Organizing citations...', icon: FiFileText },
  { label: 'Compiling report...', icon: FiEdit3 },
]

// ── ErrorBoundary ──────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[hsl(0,0%,98%)] text-[hsl(0,0%,8%)]">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-serif font-semibold mb-2">Something went wrong</h2>
            <p className="text-[hsl(0,0%,40%)] mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] rounded-none text-sm font-sans">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Sidebar Component ──────────────────────────────────────────────
function Sidebar({ activePage, onNavigate }: { activePage: string; onNavigate: (p: string) => void }) {
  const navItems = [
    { id: 'research', label: 'Research', icon: FiSearch },
    { id: 'history', label: 'History', icon: FiClock },
    { id: 'settings', label: 'Settings', icon: FiSettings },
  ]

  return (
    <aside className="w-[260px] min-h-screen bg-[hsl(0,0%,96%)] border-r border-[hsl(0,0%,85%)] flex flex-col fixed left-0 top-0 z-20">
      <div className="px-6 py-6 border-b border-[hsl(0,0%,85%)]">
        <h1 className="font-serif font-bold text-xl tracking-[-0.02em] text-[hsl(0,0%,8%)]">ScholarFlow</h1>
        <p className="text-xs text-[hsl(0,0%,40%)] mt-1 font-sans">AI Research Assistant</p>
      </div>
      <nav className="flex-1 py-4">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activePage === item.id
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-6 py-3 text-sm font-sans transition-colors ${isActive ? 'bg-[hsl(0,0%,90%)] text-[hsl(0,0%,8%)] font-medium border-l-2 border-[hsl(0,0%,8%)]' : 'text-[hsl(0,0%,40%)] hover:bg-[hsl(0,0%,92%)] hover:text-[hsl(0,0%,20%)] border-l-2 border-transparent'}`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          )
        })}
      </nav>
      <div className="px-6 py-4 border-t border-[hsl(0,0%,85%)]">
        <div className="text-[10px] text-[hsl(0,0%,60%)] font-sans uppercase tracking-widest">Agents</div>
        <div className="mt-2 space-y-1.5">
          <AgentStatusLine name="Research Coordinator" />
          <AgentStatusLine name="Gmail Delivery" />
          <AgentStatusLine name="Teams Delivery" />
        </div>
      </div>
    </aside>
  )
}

function AgentStatusLine({ name, active }: { name: string; active?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-[hsl(0,80%,45%)]' : 'bg-[hsl(120,40%,55%)]'}`} />
      <span className="text-[11px] text-[hsl(0,0%,40%)] font-sans truncate">{name}</span>
      {active && <span className="text-[9px] text-[hsl(0,80%,45%)] font-sans ml-auto">active</span>}
    </div>
  )
}

// ── Confidence Badge ───────────────────────────────────────────────
function ConfidenceBadge({ confidence }: { confidence: string }) {
  const lower = (confidence ?? '').toLowerCase()
  let color = 'bg-[hsl(0,0%,92%)] text-[hsl(0,0%,40%)]'
  if (lower === 'high') color = 'bg-[hsl(145,40%,92%)] text-[hsl(145,50%,30%)]'
  if (lower === 'medium') color = 'bg-[hsl(40,70%,92%)] text-[hsl(40,60%,30%)]'
  if (lower === 'low') color = 'bg-[hsl(0,60%,94%)] text-[hsl(0,50%,40%)]'
  return <span className={`px-2 py-0.5 text-[10px] font-sans font-medium uppercase tracking-wider rounded-none ${color}`}>{confidence ?? 'N/A'}</span>
}

// ── Score Badge ────────────────────────────────────────────────────
function ScoreBadge({ score }: { score: number }) {
  const pct = Math.round((score ?? 0) * 100)
  let color = 'border-[hsl(0,0%,75%)] text-[hsl(0,0%,40%)]'
  if (pct >= 90) color = 'border-[hsl(0,80%,45%)] text-[hsl(0,80%,45%)]'
  else if (pct >= 70) color = 'border-[hsl(40,70%,50%)] text-[hsl(40,70%,40%)]'
  return <span className={`inline-flex items-center px-2 py-0.5 text-xs font-mono border rounded-none ${color}`}>{pct}%</span>
}

// ── Paper Card ─────────────────────────────────────────────────────
function PaperCard({ paper }: { paper: Paper }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <ScoreBadge score={paper?.relevance_score ?? 0} />
            <h4 className="font-serif font-semibold text-sm text-[hsl(0,0%,8%)] leading-snug">{paper?.title ?? 'Untitled'}</h4>
          </div>
          <p className="text-xs text-[hsl(0,0%,40%)] font-sans mt-1">{paper?.authors ?? 'Unknown authors'}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {paper?.arxiv_url && (
            <a href={paper.arxiv_url} target="_blank" rel="noopener noreferrer" className="text-[hsl(0,0%,40%)] hover:text-[hsl(0,80%,45%)] transition-colors">
              <FiExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button onClick={() => setExpanded(!expanded)} className="text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors">
            {expanded ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-3 pt-3 border-t border-[hsl(0,0%,90%)]">
          <p className="text-sm text-[hsl(0,0%,25%)] leading-[1.7] font-sans">{paper?.abstract_summary ?? 'No abstract available.'}</p>
        </div>
      )}
    </div>
  )
}

// ── Citation Row ───────────────────────────────────────────────────
function CitationRow({ citation }: { citation: Citation }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = useCallback(() => {
    if (citation?.full_citation) {
      navigator.clipboard.writeText(citation.full_citation)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [citation?.full_citation])

  return (
    <div className="flex items-start gap-3 py-3 border-b border-[hsl(0,0%,92%)] last:border-b-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[hsl(0,0%,25%)] font-sans leading-[1.7]">{citation?.full_citation ?? ''}</p>
        <p className="text-xs text-[hsl(0,0%,55%)] font-mono mt-1">In-text: {citation?.in_text_citation ?? ''}</p>
      </div>
      <button onClick={handleCopy} className="flex-shrink-0 p-1.5 text-[hsl(0,0%,50%)] hover:text-[hsl(0,0%,8%)] transition-colors" title="Copy citation">
        {copied ? <FiCheck className="w-3.5 h-3.5 text-[hsl(145,50%,40%)]" /> : <FiCopy className="w-3.5 h-3.5" />}
      </button>
    </div>
  )
}

// ── Research Input Form ────────────────────────────────────────────
function ResearchInputForm({
  onSubmit,
  isLoading,
  defaults,
}: {
  onSubmit: (query: string, format: string, deliverables: string[], depth: string) => void
  isLoading: boolean
  defaults: { citationFormat: string; deliverables: string[]; depth: string }
}) {
  const [query, setQuery] = useState('')
  const [citationFormat, setCitationFormat] = useState(defaults.citationFormat)
  const [deliverables, setDeliverables] = useState<string[]>(defaults.deliverables)
  const [depth, setDepth] = useState(defaults.depth)

  const deliverableOptions = ['Summaries', 'Comparative Analysis', 'Literature Review', 'Citations', 'Q&A']
  const depthOptions = ['Quick', 'Standard', 'Deep']

  const toggleDeliverable = (d: string) => {
    setDeliverables(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])
  }

  return (
    <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white">
      <div className="px-6 py-5 border-b border-[hsl(0,0%,90%)]">
        <h2 className="font-serif font-bold text-lg tracking-[-0.02em] text-[hsl(0,0%,8%)]">New Research Query</h2>
        <p className="text-xs text-[hsl(0,0%,50%)] font-sans mt-1">Enter a research topic or question to begin</p>
      </div>
      <div className="p-6 space-y-5">
        <div>
          <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-2 uppercase tracking-wider">Research Topic or Question</label>
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Recent advances in transformer architectures for natural language processing"
            rows={4}
            className="w-full border border-[hsl(0,0%,85%)] rounded-none px-4 py-3 text-sm font-sans text-[hsl(0,0%,8%)] placeholder:text-[hsl(0,0%,65%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors resize-none leading-[1.7]"
          />
        </div>

        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-2 uppercase tracking-wider">Citation Format</label>
            <select
              value={citationFormat}
              onChange={(e) => setCitationFormat(e.target.value)}
              className="w-full border border-[hsl(0,0%,85%)] rounded-none px-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors appearance-none cursor-pointer"
            >
              <option value="APA">APA (7th Edition)</option>
              <option value="MLA">MLA (9th Edition)</option>
              <option value="Chicago">Chicago (17th Edition)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-2 uppercase tracking-wider">Research Depth</label>
            <div className="flex gap-0">
              {depthOptions.map((d) => (
                <button
                  key={d}
                  onClick={() => setDepth(d)}
                  className={`flex-1 py-2.5 text-xs font-sans font-medium border border-[hsl(0,0%,85%)] transition-colors ${depth === d ? 'bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] border-[hsl(0,0%,8%)]' : 'bg-white text-[hsl(0,0%,40%)] hover:bg-[hsl(0,0%,96%)]'} ${d === 'Quick' ? 'rounded-none' : ''} ${d === 'Standard' ? 'border-l-0 border-r-0' : ''}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-2 uppercase tracking-wider">Deliverables</label>
          <div className="flex flex-wrap gap-2">
            {deliverableOptions.map((d) => {
              const isChecked = deliverables.includes(d)
              return (
                <button
                  key={d}
                  onClick={() => toggleDeliverable(d)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-sans border rounded-none transition-colors ${isChecked ? 'bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] border-[hsl(0,0%,8%)]' : 'bg-white text-[hsl(0,0%,40%)] border-[hsl(0,0%,85%)] hover:bg-[hsl(0,0%,96%)]'}`}
                >
                  {isChecked ? <FiCheck className="w-3 h-3" /> : <span className="w-3 h-3 border border-current rounded-none inline-block" />}
                  {d}
                </button>
              )
            })}
          </div>
        </div>

        <button
          onClick={() => query.trim() && onSubmit(query.trim(), citationFormat, deliverables, depth)}
          disabled={isLoading || !query.trim()}
          className="w-full py-3 bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] font-serif font-semibold text-sm tracking-[-0.02em] rounded-none transition-colors hover:bg-[hsl(0,0%,15%)] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <FiSearch className="w-4 h-4" />
          Run Research
        </button>
      </div>
    </div>
  )
}

// ── Loading Indicator ──────────────────────────────────────────────
function LoadingIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-8">
      <h3 className="font-serif font-bold text-base text-[hsl(0,0%,8%)] mb-6 tracking-[-0.02em]">Research in Progress</h3>
      <div className="space-y-4">
        {LOADING_STEPS.map((step, idx) => {
          const Icon = step.icon
          const isActive = idx === currentStep
          const isDone = idx < currentStep
          return (
            <div key={idx} className="flex items-center gap-4">
              <div className={`w-8 h-8 flex items-center justify-center border rounded-none transition-all ${isDone ? 'bg-[hsl(0,0%,8%)] border-[hsl(0,0%,8%)] text-white' : isActive ? 'border-[hsl(0,80%,45%)] text-[hsl(0,80%,45%)]' : 'border-[hsl(0,0%,85%)] text-[hsl(0,0%,60%)]'}`}>
                {isDone ? <FiCheck className="w-4 h-4" /> : <Icon className={`w-4 h-4 ${isActive ? 'animate-pulse' : ''}`} />}
              </div>
              <span className={`text-sm font-sans ${isDone ? 'text-[hsl(0,0%,8%)] font-medium' : isActive ? 'text-[hsl(0,80%,45%)] font-medium' : 'text-[hsl(0,0%,60%)]'}`}>{step.label}</span>
              {isActive && <span className="w-2 h-2 rounded-full bg-[hsl(0,80%,45%)] animate-pulse ml-auto" />}
            </div>
          )
        })}
      </div>
      <div className="mt-6">
        <div className="h-1 bg-[hsl(0,0%,92%)] rounded-none overflow-hidden">
          <div className="h-full bg-[hsl(0,0%,8%)] transition-all duration-700" style={{ width: `${((currentStep + 1) / LOADING_STEPS.length) * 100}%` }} />
        </div>
        <p className="text-xs text-[hsl(0,0%,50%)] font-sans mt-2">This may take a moment. The research coordinator is orchestrating multiple sub-agents.</p>
      </div>
    </div>
  )
}

// ── Research Output View ───────────────────────────────────────────
function ResearchOutputView({
  results,
  onBack,
  onSendGmail,
  onSendTeams,
  query,
}: {
  results: ResearchResult
  onBack: () => void
  onSendGmail: () => void
  onSendTeams: () => void
  query: string
}) {
  const [activeTab, setActiveTab] = useState('summary')
  const [editingReview, setEditingReview] = useState(false)
  const [reviewText, setReviewText] = useState(results?.literature_review ?? '')
  const [allCopied, setAllCopied] = useState(false)

  const tabs = [
    { id: 'summary', label: 'Summary', icon: FiAlignLeft },
    { id: 'insights', label: 'Insights', icon: FiZap },
    { id: 'comparative', label: 'Analysis', icon: FiLayers },
    { id: 'review', label: 'Literature Review', icon: FiBook },
    { id: 'citations', label: 'Citations', icon: FiFileText },
    { id: 'qa', label: 'Q&A', icon: FiHelpCircle },
  ]

  const papers = Array.isArray(results?.papers) ? results.papers : []
  const insights = Array.isArray(results?.key_insights) ? results.key_insights : []
  const citations = Array.isArray(results?.citations) ? results.citations : []

  const handleCopyAll = useCallback(() => {
    const allText = citations.map(c => c?.full_citation ?? '').join('\n\n')
    navigator.clipboard.writeText(allText)
    setAllCopied(true)
    setTimeout(() => setAllCopied(false), 2000)
  }, [citations])

  const themeGroups: Record<string, KeyInsight[]> = {}
  insights.forEach(insight => {
    const theme = insight?.theme ?? 'General'
    if (!themeGroups[theme]) themeGroups[theme] = []
    themeGroups[theme].push(insight)
  })

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-5 border-b border-[hsl(0,0%,85%)] mb-6">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="font-serif font-bold text-lg tracking-[-0.02em] text-[hsl(0,0%,8%)]">{query}</h2>
            <p className="text-xs text-[hsl(0,0%,50%)] font-sans mt-0.5">{results?.total_papers_found ?? 0} papers found</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-[hsl(0,0%,85%)] mb-6 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-sans font-medium transition-colors whitespace-nowrap border-b-2 ${isActive ? 'border-[hsl(0,0%,8%)] text-[hsl(0,0%,8%)]' : 'border-transparent text-[hsl(0,0%,50%)] hover:text-[hsl(0,0%,30%)]'}`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto pb-24">
        {activeTab === 'summary' && (
          <div className="space-y-5">
            <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
              <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-4">Research Summary</h3>
              {renderMarkdown(results?.research_summary ?? '')}
            </div>
            <div>
              <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-3">Papers ({papers.length})</h3>
              <div className="space-y-3">
                {papers.map((paper, idx) => (
                  <PaperCard key={idx} paper={paper} />
                ))}
                {papers.length === 0 && (
                  <p className="text-sm text-[hsl(0,0%,50%)] font-sans py-4">No papers found in this result.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'insights' && (
          <div className="space-y-6">
            {Object.keys(themeGroups).length > 0 ? (
              Object.entries(themeGroups).map(([theme, items]) => (
                <div key={theme}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 bg-[hsl(0,80%,45%)] rounded-full" />
                    <h3 className="font-serif font-bold text-sm tracking-[-0.02em] text-[hsl(0,0%,8%)] uppercase">{theme}</h3>
                  </div>
                  <div className="space-y-3">
                    {items.map((insight, idx) => (
                      <div key={idx} className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-5">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <ConfidenceBadge confidence={insight?.confidence ?? 'N/A'} />
                        </div>
                        <p className="text-sm text-[hsl(0,0%,25%)] font-sans leading-[1.7]">{insight?.insight ?? ''}</p>
                        {insight?.source_papers && (
                          <p className="text-xs text-[hsl(0,0%,55%)] font-sans mt-3 pt-2 border-t border-[hsl(0,0%,92%)]">
                            Sources: {insight.source_papers}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-[hsl(0,0%,50%)] font-sans py-4">No insights available.</p>
            )}
          </div>
        )}

        {activeTab === 'comparative' && (
          <div className="space-y-5">
            {[
              { key: 'agreements', label: 'Agreements', icon: FiCheckCircle },
              { key: 'disagreements', label: 'Disagreements', icon: FiAlertCircle },
              { key: 'gaps', label: 'Research Gaps', icon: FiHelpCircle },
            ].map(({ key, label, icon: Icon }) => (
              <div key={key} className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Icon className="w-4 h-4 text-[hsl(0,80%,45%)]" />
                  <h3 className="font-serif font-bold text-sm tracking-[-0.02em] text-[hsl(0,0%,8%)]">{label}</h3>
                </div>
                {renderMarkdown((results?.comparative_analysis as any)?.[key] ?? 'No data available.')}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'review' && (
          <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)]">Literature Review Draft</h3>
              <button
                onClick={() => setEditingReview(!editingReview)}
                className="flex items-center gap-1.5 text-xs font-sans text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors"
              >
                <FiEdit3 className="w-3.5 h-3.5" />
                {editingReview ? 'Preview' : 'Edit'}
              </button>
            </div>
            {editingReview ? (
              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="w-full border border-[hsl(0,0%,85%)] rounded-none px-4 py-3 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors resize-y min-h-[300px] leading-[1.7]"
                rows={20}
              />
            ) : (
              renderMarkdown(reviewText || 'No literature review available.')
            )}
          </div>
        )}

        {activeTab === 'citations' && (
          <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)]">
                Citations ({citations.length})
              </h3>
              {citations.length > 0 && (
                <button onClick={handleCopyAll} className="flex items-center gap-1.5 text-xs font-sans text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors px-3 py-1.5 border border-[hsl(0,0%,85%)] rounded-none">
                  {allCopied ? <FiCheck className="w-3 h-3 text-[hsl(145,50%,40%)]" /> : <FiCopy className="w-3 h-3" />}
                  {allCopied ? 'Copied' : 'Copy All'}
                </button>
              )}
            </div>
            <div>
              {citations.map((c, idx) => (
                <CitationRow key={idx} citation={c} />
              ))}
              {citations.length === 0 && (
                <p className="text-sm text-[hsl(0,0%,50%)] font-sans py-4">No citations available.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'qa' && (
          <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
            <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-4">Research Answer</h3>
            {renderMarkdown(results?.research_answer ?? 'No research answer available.')}
          </div>
        )}
      </div>

      {/* Delivery Action Bar */}
      <div className="fixed bottom-0 right-0 left-[260px] bg-white border-t border-[hsl(0,0%,85%)] px-8 py-4 flex items-center justify-end gap-3 z-10">
        <span className="text-xs text-[hsl(0,0%,50%)] font-sans mr-auto">Share this research</span>
        <button onClick={onSendGmail} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[hsl(0,0%,85%)] text-[hsl(0,0%,30%)] text-xs font-sans font-medium rounded-none hover:bg-[hsl(0,0%,96%)] transition-colors">
          <FiMail className="w-3.5 h-3.5" />
          Send via Gmail
        </button>
        <button onClick={onSendTeams} className="flex items-center gap-2 px-4 py-2.5 bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] text-xs font-sans font-medium rounded-none hover:bg-[hsl(0,0%,15%)] transition-colors">
          <FiMessageSquare className="w-3.5 h-3.5" />
          Send via Teams
        </button>
      </div>
    </div>
  )
}

// ── Gmail Modal ────────────────────────────────────────────────────
function GmailModal({
  open,
  onClose,
  onSend,
  sending,
  status,
  results,
}: {
  open: boolean
  onClose: () => void
  onSend: (recipient: string, subject: string) => void
  sending: boolean
  status: string
  results: ResearchResult | null
}) {
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')

  useEffect(() => {
    if (open && results) {
      setSubject(`Research Summary: ${(results?.research_summary ?? '').slice(0, 60)}...`)
    }
  }, [open, results])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white border border-[hsl(0,0%,85%)] rounded-none w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(0,0%,90%)]">
          <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)]">Send via Gmail</h3>
          <button onClick={onClose} className="p-1 text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors">
            <FiX className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-1.5 uppercase tracking-wider">Recipient Email *</label>
            <input
              type="email"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="colleague@university.edu"
              className="w-full border border-[hsl(0,0%,85%)] rounded-none px-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors placeholder:text-[hsl(0,0%,65%)]"
            />
          </div>
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-1.5 uppercase tracking-wider">Subject *</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Research Summary: ..."
              className="w-full border border-[hsl(0,0%,85%)] rounded-none px-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors placeholder:text-[hsl(0,0%,65%)]"
            />
          </div>
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-1.5 uppercase tracking-wider">Preview</label>
            <div className="border border-[hsl(0,0%,90%)] rounded-none bg-[hsl(0,0%,98%)] p-4 max-h-40 overflow-y-auto">
              <p className="text-xs text-[hsl(0,0%,40%)] font-sans leading-[1.7]">
                {results?.research_summary ? (results.research_summary.length > 300 ? results.research_summary.slice(0, 300) + '...' : results.research_summary) : 'No content to preview.'}
              </p>
            </div>
          </div>
          {status && (
            <div className={`flex items-center gap-2 px-3 py-2 text-xs font-sans rounded-none ${status.toLowerCase().includes('success') || status.toLowerCase().includes('sent') ? 'bg-[hsl(145,40%,92%)] text-[hsl(145,50%,30%)]' : status.toLowerCase().includes('error') || status.toLowerCase().includes('fail') ? 'bg-[hsl(0,60%,94%)] text-[hsl(0,50%,40%)]' : 'bg-[hsl(0,0%,94%)] text-[hsl(0,0%,40%)]'}`}>
              {status.toLowerCase().includes('success') || status.toLowerCase().includes('sent') ? <FiCheckCircle className="w-3.5 h-3.5" /> : status.toLowerCase().includes('error') || status.toLowerCase().includes('fail') ? <FiAlertCircle className="w-3.5 h-3.5" /> : null}
              {status}
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[hsl(0,0%,90%)]">
          <button onClick={onClose} className="px-4 py-2 text-xs font-sans text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors">Cancel</button>
          <button
            onClick={() => onSend(recipient, subject)}
            disabled={sending || !recipient.trim() || !subject.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] text-xs font-sans font-medium rounded-none hover:bg-[hsl(0,0%,15%)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {sending ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <FiSend className="w-3.5 h-3.5" />
                Send Email
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Teams Modal ────────────────────────────────────────────────────
function TeamsModal({
  open,
  onClose,
  onSend,
  sending,
  status,
  results,
}: {
  open: boolean
  onClose: () => void
  onSend: (team: string, channel: string) => void
  sending: boolean
  status: string
  results: ResearchResult | null
}) {
  const [team, setTeam] = useState('')
  const [channel, setChannel] = useState('')

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white border border-[hsl(0,0%,85%)] rounded-none w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(0,0%,90%)]">
          <h3 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)]">Send via Teams</h3>
          <button onClick={onClose} className="p-1 text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors">
            <FiX className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-1.5 uppercase tracking-wider">Team Name *</label>
            <input
              type="text"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="e.g., Research Department"
              className="w-full border border-[hsl(0,0%,85%)] rounded-none px-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors placeholder:text-[hsl(0,0%,65%)]"
            />
          </div>
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-1.5 uppercase tracking-wider">Channel Name *</label>
            <input
              type="text"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="e.g., General"
              className="w-full border border-[hsl(0,0%,85%)] rounded-none px-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors placeholder:text-[hsl(0,0%,65%)]"
            />
          </div>
          <div>
            <label className="block text-xs font-sans font-medium text-[hsl(0,0%,30%)] mb-1.5 uppercase tracking-wider">Preview</label>
            <div className="border border-[hsl(0,0%,90%)] rounded-none bg-[hsl(0,0%,98%)] p-4 max-h-40 overflow-y-auto">
              <p className="text-xs text-[hsl(0,0%,40%)] font-sans leading-[1.7]">
                {results?.research_summary ? (results.research_summary.length > 300 ? results.research_summary.slice(0, 300) + '...' : results.research_summary) : 'No content to preview.'}
              </p>
            </div>
          </div>
          {status && (
            <div className={`flex items-center gap-2 px-3 py-2 text-xs font-sans rounded-none ${status.toLowerCase().includes('success') || status.toLowerCase().includes('sent') || status.toLowerCase().includes('posted') ? 'bg-[hsl(145,40%,92%)] text-[hsl(145,50%,30%)]' : status.toLowerCase().includes('error') || status.toLowerCase().includes('fail') ? 'bg-[hsl(0,60%,94%)] text-[hsl(0,50%,40%)]' : 'bg-[hsl(0,0%,94%)] text-[hsl(0,0%,40%)]'}`}>
              {status.toLowerCase().includes('success') || status.toLowerCase().includes('sent') || status.toLowerCase().includes('posted') ? <FiCheckCircle className="w-3.5 h-3.5" /> : status.toLowerCase().includes('error') || status.toLowerCase().includes('fail') ? <FiAlertCircle className="w-3.5 h-3.5" /> : null}
              {status}
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[hsl(0,0%,90%)]">
          <button onClick={onClose} className="px-4 py-2 text-xs font-sans text-[hsl(0,0%,40%)] hover:text-[hsl(0,0%,8%)] transition-colors">Cancel</button>
          <button
            onClick={() => onSend(team, channel)}
            disabled={sending || !team.trim() || !channel.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] text-xs font-sans font-medium rounded-none hover:bg-[hsl(0,0%,15%)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {sending ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <FiSend className="w-3.5 h-3.5" />
                Post to Teams
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Session Card ───────────────────────────────────────────────────
function SessionCard({ session, onClick }: { session: Session; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full text-left border border-[hsl(0,0%,85%)] rounded-none bg-white p-5 hover:bg-[hsl(0,0%,98%)] transition-colors group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h4 className="font-serif font-semibold text-sm text-[hsl(0,0%,8%)] truncate group-hover:text-[hsl(0,80%,45%)] transition-colors">{session?.query ?? 'Untitled'}</h4>
          <p className="text-xs text-[hsl(0,0%,55%)] font-sans mt-1">{session?.date ?? ''}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-mono text-[hsl(0,0%,40%)] bg-[hsl(0,0%,94%)] px-2 py-0.5">{session?.paperCount ?? 0} papers</span>
          <FiExternalLink className="w-3.5 h-3.5 text-[hsl(0,0%,60%)] group-hover:text-[hsl(0,80%,45%)] transition-colors" />
        </div>
      </div>
      {Array.isArray(session?.deliverables) && session.deliverables.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {session.deliverables.map((d, idx) => (
            <span key={idx} className="text-[10px] font-sans text-[hsl(0,0%,50%)] bg-[hsl(0,0%,94%)] px-2 py-0.5 rounded-none">{d}</span>
          ))}
        </div>
      )}
    </button>
  )
}

// ── History Page ───────────────────────────────────────────────────
function HistoryPage({ sessions, onOpenSession }: { sessions: Session[]; onOpenSession: (s: Session) => void }) {
  const [filter, setFilter] = useState('')
  const filtered = Array.isArray(sessions)
    ? sessions.filter(s => (s?.query ?? '').toLowerCase().includes(filter.toLowerCase()))
    : []

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-serif font-bold text-xl tracking-[-0.02em] text-[hsl(0,0%,8%)]">Research History</h2>
        <span className="text-xs text-[hsl(0,0%,50%)] font-sans">{filtered.length} session{filtered.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="relative mb-5">
        <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(0,0%,55%)]" />
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by keyword..."
          className="w-full border border-[hsl(0,0%,85%)] rounded-none pl-9 pr-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors placeholder:text-[hsl(0,0%,65%)]"
        />
      </div>
      {filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((s) => (
            <SessionCard key={s.id} session={s} onClick={() => onOpenSession(s)} />
          ))}
        </div>
      ) : (
        <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-10 text-center">
          <FiClock className="w-8 h-8 text-[hsl(0,0%,75%)] mx-auto mb-3" />
          <p className="text-sm text-[hsl(0,0%,50%)] font-sans">No research history yet. Start your first research session.</p>
        </div>
      )}
    </div>
  )
}

// ── Settings Page ──────────────────────────────────────────────────
function SettingsPage({
  defaultFormat,
  setDefaultFormat,
  defaultDeliverables,
  setDefaultDeliverables,
  defaultDepth,
  setDefaultDepth,
}: {
  defaultFormat: string
  setDefaultFormat: (v: string) => void
  defaultDeliverables: string[]
  setDefaultDeliverables: (v: string[]) => void
  defaultDepth: string
  setDefaultDepth: (v: string) => void
}) {
  const deliverableOptions = ['Summaries', 'Comparative Analysis', 'Literature Review', 'Citations', 'Q&A']
  const toggleDel = (d: string) => {
    setDefaultDeliverables(
      defaultDeliverables.includes(d)
        ? defaultDeliverables.filter(x => x !== d)
        : [...defaultDeliverables, d]
    )
  }

  return (
    <div>
      <h2 className="font-serif font-bold text-xl tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-6">Settings</h2>
      <div className="space-y-6">
        <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
          <h3 className="font-serif font-semibold text-sm tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-4">Default Citation Format</h3>
          <select
            value={defaultFormat}
            onChange={(e) => setDefaultFormat(e.target.value)}
            className="w-full max-w-xs border border-[hsl(0,0%,85%)] rounded-none px-3 py-2.5 text-sm font-sans text-[hsl(0,0%,8%)] bg-white focus:outline-none focus:border-[hsl(0,0%,50%)] transition-colors appearance-none cursor-pointer"
          >
            <option value="APA">APA (7th Edition)</option>
            <option value="MLA">MLA (9th Edition)</option>
            <option value="Chicago">Chicago (17th Edition)</option>
          </select>
        </div>

        <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
          <h3 className="font-serif font-semibold text-sm tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-4">Default Deliverables</h3>
          <div className="flex flex-wrap gap-2">
            {deliverableOptions.map((d) => {
              const isChecked = defaultDeliverables.includes(d)
              return (
                <button
                  key={d}
                  onClick={() => toggleDel(d)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-sans border rounded-none transition-colors ${isChecked ? 'bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] border-[hsl(0,0%,8%)]' : 'bg-white text-[hsl(0,0%,40%)] border-[hsl(0,0%,85%)] hover:bg-[hsl(0,0%,96%)]'}`}
                >
                  {isChecked ? <FiCheck className="w-3 h-3" /> : <span className="w-3 h-3 border border-current rounded-none inline-block" />}
                  {d}
                </button>
              )
            })}
          </div>
        </div>

        <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
          <h3 className="font-serif font-semibold text-sm tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-4">Default Research Depth</h3>
          <div className="flex gap-0 max-w-xs">
            {['Quick', 'Standard', 'Deep'].map((d) => (
              <button
                key={d}
                onClick={() => setDefaultDepth(d)}
                className={`flex-1 py-2.5 text-xs font-sans font-medium border border-[hsl(0,0%,85%)] transition-colors ${defaultDepth === d ? 'bg-[hsl(0,0%,8%)] text-[hsl(0,0%,98%)] border-[hsl(0,0%,8%)]' : 'bg-white text-[hsl(0,0%,40%)] hover:bg-[hsl(0,0%,96%)]'} ${d === 'Standard' ? 'border-l-0 border-r-0' : ''}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white p-6">
          <h3 className="font-serif font-semibold text-sm tracking-[-0.02em] text-[hsl(0,0%,8%)] mb-4">Integrations</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FiMail className="w-4 h-4 text-[hsl(0,0%,40%)]" />
                <span className="text-sm font-sans text-[hsl(0,0%,20%)]">Gmail</span>
              </div>
              <span className="text-[10px] font-sans font-medium uppercase tracking-wider text-[hsl(145,50%,35%)] bg-[hsl(145,40%,92%)] px-2 py-0.5 rounded-none">Connected</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FiMessageSquare className="w-4 h-4 text-[hsl(0,0%,40%)]" />
                <span className="text-sm font-sans text-[hsl(0,0%,20%)]">Microsoft Teams</span>
              </div>
              <span className="text-[10px] font-sans font-medium uppercase tracking-wider text-[hsl(145,50%,35%)] bg-[hsl(145,40%,92%)] px-2 py-0.5 rounded-none">Connected</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main Page Component ────────────────────────────────────────────
export default function Page() {
  // Navigation
  const [activePage, setActivePage] = useState('research')

  // Research state
  const [isLoading, setIsLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [researchResults, setResearchResults] = useState<ResearchResult | null>(null)
  const [currentQuery, setCurrentQuery] = useState('')
  const [showOutput, setShowOutput] = useState(false)

  // Sessions
  const [sessions, setSessions] = useState<Session[]>([])

  // Delivery modals
  const [showGmailModal, setShowGmailModal] = useState(false)
  const [showTeamsModal, setShowTeamsModal] = useState(false)
  const [sendingGmail, setSendingGmail] = useState(false)
  const [sendingTeams, setSendingTeams] = useState(false)
  const [gmailStatus, setGmailStatus] = useState('')
  const [teamsStatus, setTeamsStatus] = useState('')

  // Settings defaults
  const [defaultFormat, setDefaultFormat] = useState('APA')
  const [defaultDeliverables, setDefaultDeliverables] = useState<string[]>(['Summaries', 'Comparative Analysis', 'Literature Review', 'Citations', 'Q&A'])
  const [defaultDepth, setDefaultDepth] = useState('Standard')

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Loading step timer
  const loadingIntervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (isLoading) {
      setLoadingStep(0)
      loadingIntervalRef.current = setInterval(() => {
        setLoadingStep(prev => {
          if (prev < LOADING_STEPS.length - 1) return prev + 1
          return prev
        })
      }, 4000)
    } else {
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current)
        loadingIntervalRef.current = null
      }
    }
    return () => {
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current)
      }
    }
  }, [isLoading])

  // Handle sample data toggle
  useEffect(() => {
    if (showSampleData) {
      setSessions(SAMPLE_SESSIONS)
    } else {
      setSessions(prev => prev.filter(s => !s.id.startsWith('sample-')))
    }
  }, [showSampleData])

  // Run research
  const handleRunResearch = useCallback(async (query: string, format: string, deliverables: string[], depth: string) => {
    setIsLoading(true)
    setCurrentQuery(query)
    setShowOutput(false)
    setActiveAgentId(RESEARCH_COORDINATOR_ID)

    const message = `Research the following topic: "${query}".
Citation format: ${format}.
Research depth: ${depth}.
Requested deliverables: ${deliverables.join(', ')}.
Please provide a comprehensive research analysis including paper summaries, key insights, comparative analysis, literature review, formatted citations, and a direct answer to the research question.`

    try {
      const result = await callAIAgent(message, RESEARCH_COORDINATOR_ID)
      const data = parseAgentResponse(result)

      if (data) {
        const parsed: ResearchResult = {
          research_summary: data?.research_summary ?? data?.summary ?? '',
          papers: Array.isArray(data?.papers) ? data.papers : [],
          key_insights: Array.isArray(data?.key_insights) ? data.key_insights : [],
          comparative_analysis: {
            agreements: data?.comparative_analysis?.agreements ?? '',
            disagreements: data?.comparative_analysis?.disagreements ?? '',
            gaps: data?.comparative_analysis?.gaps ?? '',
          },
          literature_review: data?.literature_review ?? '',
          citations: Array.isArray(data?.citations) ? data.citations : [],
          research_answer: data?.research_answer ?? data?.answer ?? data?.text ?? '',
          total_papers_found: data?.total_papers_found ?? (Array.isArray(data?.papers) ? data.papers.length : 0),
        }

        setResearchResults(parsed)
        setShowOutput(true)

        const newSession: Session = {
          id: `session-${Date.now()}`,
          query,
          date: new Date().toISOString().split('T')[0],
          paperCount: parsed.total_papers_found,
          deliverables,
          results: parsed,
          citationFormat: format,
          depth,
        }
        setSessions(prev => [newSession, ...prev])
      } else {
        setResearchResults(null)
      }
    } catch {
      setResearchResults(null)
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [])

  // Send via Gmail
  const handleSendGmail = useCallback(async (recipient: string, subject: string) => {
    if (!researchResults) return
    setSendingGmail(true)
    setGmailStatus('')
    setActiveAgentId(GMAIL_AGENT_ID)

    const summaryContent = JSON.stringify({
      research_summary: researchResults.research_summary,
      total_papers_found: researchResults.total_papers_found,
      research_answer: researchResults.research_answer,
      papers: Array.isArray(researchResults.papers) ? researchResults.papers.map(p => ({ title: p?.title, authors: p?.authors })) : [],
      citations: Array.isArray(researchResults.citations) ? researchResults.citations.map(c => c?.full_citation) : [],
    })

    const message = `Send the following research summary to ${recipient} with subject "${subject}". Content: ${summaryContent}`

    try {
      const result = await callAIAgent(message, GMAIL_AGENT_ID)
      const data = parseAgentResponse(result)
      if (result?.success) {
        setGmailStatus(data?.status ?? data?.message ?? 'Email sent successfully.')
      } else {
        setGmailStatus(result?.error ?? 'Failed to send email. Please try again.')
      }
    } catch {
      setGmailStatus('Error sending email. Please try again.')
    } finally {
      setSendingGmail(false)
      setActiveAgentId(null)
    }
  }, [researchResults])

  // Send via Teams
  const handleSendTeams = useCallback(async (team: string, channel: string) => {
    if (!researchResults) return
    setSendingTeams(true)
    setTeamsStatus('')
    setActiveAgentId(TEAMS_AGENT_ID)

    const summaryContent = JSON.stringify({
      research_summary: researchResults.research_summary,
      total_papers_found: researchResults.total_papers_found,
      research_answer: researchResults.research_answer,
      papers: Array.isArray(researchResults.papers) ? researchResults.papers.map(p => ({ title: p?.title, authors: p?.authors })) : [],
      citations: Array.isArray(researchResults.citations) ? researchResults.citations.map(c => c?.full_citation) : [],
    })

    const message = `Post the following research summary to team "${team}" channel "${channel}". Content: ${summaryContent}`

    try {
      const result = await callAIAgent(message, TEAMS_AGENT_ID)
      const data = parseAgentResponse(result)
      if (result?.success) {
        setTeamsStatus(data?.status ?? data?.message ?? 'Message posted successfully.')
      } else {
        setTeamsStatus(result?.error ?? 'Failed to post to Teams. Please try again.')
      }
    } catch {
      setTeamsStatus('Error posting to Teams. Please try again.')
    } finally {
      setSendingTeams(false)
      setActiveAgentId(null)
    }
  }, [researchResults])

  // Open session from history
  const handleOpenSession = useCallback((session: Session) => {
    setResearchResults(session.results)
    setCurrentQuery(session.query)
    setShowOutput(true)
    setActivePage('research')
  }, [])

  // Navigate
  const handleNavigate = useCallback((page: string) => {
    setActivePage(page)
    if (page !== 'research') {
      // Keep output state intact so user can return
    }
  }, [])

  const handleBackToInput = useCallback(() => {
    setShowOutput(false)
  }, [])

  // Displayed sessions (filter sample if toggle is off)
  const displayedSessions = sessions

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[hsl(0,0%,98%)] text-[hsl(0,0%,8%)] font-sans">
        {/* Sidebar */}
        <Sidebar activePage={activePage} onNavigate={handleNavigate} />

        {/* Main Content */}
        <main className="ml-[260px] min-h-screen">
          {/* Top Bar */}
          <div className="sticky top-0 z-10 bg-[hsl(0,0%,98%)] border-b border-[hsl(0,0%,90%)] px-8 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {activeAgentId && (
                <div className="flex items-center gap-2 text-xs text-[hsl(0,80%,45%)] font-sans">
                  <span className="w-2 h-2 rounded-full bg-[hsl(0,80%,45%)] animate-pulse" />
                  {activeAgentId === RESEARCH_COORDINATOR_ID && 'Research Coordinator active'}
                  {activeAgentId === GMAIL_AGENT_ID && 'Gmail Delivery active'}
                  {activeAgentId === TEAMS_AGENT_ID && 'Teams Delivery active'}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[hsl(0,0%,50%)] font-sans">Sample Data</span>
              <button
                onClick={() => setShowSampleData(prev => !prev)}
                className={`relative w-9 h-5 rounded-full transition-colors ${showSampleData ? 'bg-[hsl(0,0%,8%)]' : 'bg-[hsl(0,0%,80%)]'}`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${showSampleData ? 'left-[18px]' : 'left-0.5'}`} />
              </button>
            </div>
          </div>

          <div className="px-8 py-8">
            {/* Research Page */}
            {activePage === 'research' && (
              <>
                {showOutput && researchResults ? (
                  <ResearchOutputView
                    results={researchResults}
                    onBack={handleBackToInput}
                    onSendGmail={() => { setGmailStatus(''); setShowGmailModal(true) }}
                    onSendTeams={() => { setTeamsStatus(''); setShowTeamsModal(true) }}
                    query={currentQuery}
                  />
                ) : isLoading ? (
                  <div className="max-w-xl mx-auto mt-12">
                    <LoadingIndicator currentStep={loadingStep} />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                    {/* Research Input - 3 cols */}
                    <div className="lg:col-span-3">
                      <ResearchInputForm
                        onSubmit={handleRunResearch}
                        isLoading={isLoading}
                        defaults={{ citationFormat: defaultFormat, deliverables: defaultDeliverables, depth: defaultDepth }}
                      />
                    </div>

                    {/* Recent Sessions - 2 cols */}
                    <div className="lg:col-span-2">
                      <div className="border border-[hsl(0,0%,85%)] rounded-none bg-white">
                        <div className="px-6 py-5 border-b border-[hsl(0,0%,90%)]">
                          <h2 className="font-serif font-bold text-base tracking-[-0.02em] text-[hsl(0,0%,8%)]">Recent Sessions</h2>
                        </div>
                        <div className="p-4">
                          {displayedSessions.length > 0 ? (
                            <div className="space-y-3">
                              {displayedSessions.slice(0, 5).map((s) => (
                                <SessionCard key={s.id} session={s} onClick={() => handleOpenSession(s)} />
                              ))}
                            </div>
                          ) : (
                            <div className="py-10 text-center">
                              <FiBookOpen className="w-8 h-8 text-[hsl(0,0%,75%)] mx-auto mb-3" />
                              <p className="text-sm text-[hsl(0,0%,50%)] font-sans">No research sessions yet.</p>
                              <p className="text-xs text-[hsl(0,0%,65%)] font-sans mt-1">Start your first research query above.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* History Page */}
            {activePage === 'history' && (
              <HistoryPage sessions={displayedSessions} onOpenSession={handleOpenSession} />
            )}

            {/* Settings Page */}
            {activePage === 'settings' && (
              <SettingsPage
                defaultFormat={defaultFormat}
                setDefaultFormat={setDefaultFormat}
                defaultDeliverables={defaultDeliverables}
                setDefaultDeliverables={setDefaultDeliverables}
                defaultDepth={defaultDepth}
                setDefaultDepth={setDefaultDepth}
              />
            )}
          </div>
        </main>

        {/* Modals */}
        <GmailModal
          open={showGmailModal}
          onClose={() => setShowGmailModal(false)}
          onSend={handleSendGmail}
          sending={sendingGmail}
          status={gmailStatus}
          results={researchResults}
        />
        <TeamsModal
          open={showTeamsModal}
          onClose={() => setShowTeamsModal(false)}
          onSend={handleSendTeams}
          sending={sendingTeams}
          status={teamsStatus}
          results={researchResults}
        />
      </div>
    </ErrorBoundary>
  )
}

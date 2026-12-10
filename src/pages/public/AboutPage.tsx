import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  BookOpenCheck,
  Database,
  FileText,
  GitBranch,
  Languages,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { LinkButton } from '@/components/common/Button';
import { PageHeader, Prose } from '@/components/common/Feedback';
import { InlineNotice } from '@/components/common/States';
import { InteractiveProcessVisual } from '@/components/visuals/ThreeDSection';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const pipeline = [
  {
    title: 'You ask',
    body: 'A question typed in Urdu, Punjabi or English — or spoken, where the browser supports speech recognition, with the transcript shown for confirmation.',
    icon: UserCheck,
  },
  {
    title: 'The reviewer-maintained knowledge base is searched',
    body: 'The public catalogue displays research records published by an authorized reviewer. Source claims and details still need confirmation with the responsible office.',
    icon: Database,
  },
  {
    title: 'The AI explains, it does not invent',
    body: 'The signed-in text assistant can retrieve published service records and search the web when needed. It may make mistakes; confirm important details with the responsible office.',
    icon: Sparkles,
  },
  {
    title: 'The source and date are shown',
    body: 'Published records may include research source claims and links. Availability varies, and publication does not guarantee accuracy.',
    icon: BadgeCheck,
  },
];

const guardrails = [
  { title: 'Drafts, not filings', body: 'Generated applications and complaints carry a visible draft label. They are never submitted anywhere by Sahara AI.', icon: FileText },
  { title: 'Indicators, not verdicts', body: 'Scam analysis reports wording patterns and safety steps. It does not prove that a message is fraudulent.', icon: ShieldCheck },
  { title: 'Review, not certification', body: 'The document tool extracts text from images on your device. It does not certify a document as genuine.', icon: BookOpenCheck },
  { title: 'Matching, not eligibility', body: 'The welfare page searches published research. It does not check eligibility; the programme authority decides.', icon: RefreshCw },
  { title: 'No private records', body: 'Sahara AI does not access government databases, does not track application status, and does not query your records.', icon: Lock },
  { title: 'Three languages, one system', body: 'The interface offers English, Urdu and Shahmukhi Punjabi. Text direction follows the script while navigation and controls keep their order.', icon: Languages },
];

/**
 * The verification workflow, defined once as data so the visual, the copy and
 * any future 3D representation of the same process cannot drift apart.
 */
const verificationStages = [
  { id: 'draft', titleKey: 'workflow.draft', descKey: 'workflow.draftDesc' },
  { id: 'review', titleKey: 'workflow.review', descKey: 'workflow.reviewDesc' },
  { id: 'approved', titleKey: 'workflow.approved', descKey: 'workflow.approvedDesc' },
  { id: 'published', titleKey: 'workflow.published', descKey: 'workflow.publishedDesc' },
] as const;

export default function AboutPage() {
  const { t } = useLanguage();
  useDocumentTitle(
    'How Sahara AI works',
    'How Sahara AI grounds civic answers in reviewed public records, displays sources and verification dates, and states the limits of what it can claim.',
  );

  return (
    <div className="container-page py-8">
      <PageHeader
        eyebrow="About the project"
        title="How Sahara AI works — and what it will not do"
        description="Sahara AI is a Final Year Project from the Department of Computer Science, University of Agriculture Faisalabad (Burewala Campus). It is built so that a citizen can check every procedural claim against a reviewed source."
      />

      <section className="mt-8" aria-labelledby="architecture">
        <h2 id="architecture" className="text-lg font-semibold text-ink-900">
          The path of an answer
        </h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2">
          {pipeline.map((step, index) => (
            <li key={step.title} className="rounded-xl border border-brand-900/[0.07] bg-paper shadow-1 p-4 shadow-card">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-brand-50 text-brand-800" aria-hidden="true">
                  <step.icon className="size-4" />
                </span>
                <span className="text-xs font-semibold tabular text-brand-700">Step {index + 1}</span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-ink-900">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8" aria-labelledby="guardrails">
        <h2 id="guardrails" className="text-lg font-semibold text-ink-900">
          Guardrails built into the product
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {guardrails.map((item) => (
            <div key={item.title} className="rounded-xl border border-brand-900/[0.07] bg-paper shadow-1 p-4">
              <item.icon className="size-4 text-brand-700" aria-hidden="true" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink-900">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-2" aria-labelledby="verification-workflow">
        <div>
          <h2 id="verification-workflow" className="text-lg font-semibold text-ink-900">
            {t('workflow.title')}
          </h2>
          <Prose className="mt-2">
            <p>{t('workflow.intro')}</p>
          </Prose>
          <InteractiveProcessVisual
            className="mt-3"
            steps={verificationStages.map((stage) => ({
              id: stage.id,
              title: t(stage.titleKey),
              description: t(stage.descKey),
            }))}
          />
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-ink-500">
            <GitBranch className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {t('workflow.auditNote')}
          </p>
        </div>

        <div className="scroll-mt-24 space-y-4" id="privacy">
          <h2 className="text-lg font-semibold text-ink-900">Privacy and data</h2>
          <Prose>
            <p>
              Registration collects a name, an email address and a preferred language. No CNIC number is required to
              use the platform.
            </p>
            <p>
              Account authentication is handled by Supabase; do not share your password with anyone. Uploaded
              documents are restricted by type and size and are processed only after you give consent. Temporary files
              follow a stated retention rule.
            </p>
            <p>
              You can delete your saved drafts and analyses from your dashboard at any time. In this development build
              those items are stored in your own browser, so clearing them deletes them locally.
            </p>
          </Prose>

          <div id="disclaimer" className="scroll-mt-24">
            <h2 className="text-lg font-semibold text-ink-900">Disclaimer</h2>
            <InlineNotice tone="warning" className="mt-2">
              <p>
                Sahara AI provides general information based on reviewed public sources. It is not a government
                service, does not issue certificates, does not submit applications, and does not provide legal advice.
                Always confirm requirements, fees and eligibility with the relevant official authority.
              </p>
            </InlineNotice>
          </div>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-brand-900/[0.07] bg-paper shadow-1 p-5" aria-labelledby="team">
        <h2 id="team" className="text-lg font-semibold text-ink-900">
          Project team
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          Two-member BSCS Final Year Project, session 2026–27. Frontend developed with React, TypeScript and Tailwind
          CSS; the planned backend uses FastAPI and PostgreSQL with a hosted language-model API.
        </p>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-ink-500">Student 1</dt>
            <dd className="font-medium text-ink-900">Muhammad Ahmad · 2023-ag-7227</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Student 2</dt>
            <dd className="font-medium text-ink-900">Rana Husnain Ali · 2023-ag-7181</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Supervisor</dt>
            <dd className="font-medium text-ink-900">Dr Muhammad Ahmad</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Committee</dt>
            <dd className="font-medium text-ink-900">Mrs. Sidra Habib · Mr. Waqas Ahmad</dd>
          </div>
        </dl>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <LinkButton to="/assistant">Try the assistant</LinkButton>
        <LinkButton to="/services" variant="outline">
          Browse services
        </LinkButton>
        <Link to="/feedback" className="inline-flex h-11 items-center px-3 text-sm font-medium text-brand-800 hover:underline">
          Report a correction
        </Link>
      </div>
    </div>
  );
}

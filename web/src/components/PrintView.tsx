import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { QRCodeSVG } from 'qrcode.react';
import type { ContentNode, FileContent, FileNode } from '../types';
import { useLanguage } from '../context/LanguageContext';
import '../print.css';

type Lang = 'de' | 'en';

/**
 * Order of the printed document. Each section starts with a section heading;
 * `pageBreak` forces it onto a new page. Files that are not listed here are
 * appended at the end, grouped by their folder, so new content is never lost.
 */
const PRINT_SECTIONS: { title: Record<Lang, string>; files: string[]; pageBreak?: boolean }[] = [
    { title: { de: 'about me', en: 'about me' }, files: ['about me/about me.md'] },
    {
        title: { de: 'lebenslauf', en: 'curriculum vitae' },
        files: ['lebenslauf/jobs.md', 'lebenslauf/ausbildungen.md'],
    },
    { title: { de: 'projekte', en: 'projects' }, files: ['projekte/*'], pageBreak: true },
    { title: { de: 'interessen', en: 'interests' }, files: ['about me/interessen.md'], pageBreak: true },
];

const LINKS: { url: string; label: Record<Lang, string> }[] = [
    { url: 'https://www.chrusu.ch', label: { de: 'dieser cv, online & interaktiv', en: 'this cv, online & interactive' } },
    { url: 'https://www.hinderling-internet-handwerk.ch', label: { de: 'meine firma', en: 'my business' } },
];

const LABELS: Record<Lang, { links: string; linksIntro: string; page: string }> = {
    de: { links: 'links', linksIntro: 'scannen oder klicken – ich freue mich auf deinen besuch!', page: 'cv' },
    en: { links: 'links', linksIntro: 'scan or click – looking forward to your visit!', page: 'cv' },
};

interface TimelineItem {
    title: string;
    date: string;
    institution?: string;
    location?: string;
    details?: string[];
}

interface FlatFile {
    path: string;
    folder: string;
    node: FileNode;
}

const flattenFiles = (nodes: ContentNode[], parent = ''): FlatFile[] =>
    nodes.flatMap((node) => {
        const path = parent ? `${parent}/${node.name}` : node.name;
        return node.type === 'folder' ? flattenFiles(node.children, path) : [{ path, folder: parent, node }];
    });

const stripProtocol = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

// ![alt](file.png) and ![alt](<file with spaces.png>)
const IMAGE_RE = /!\[([^\]]*)\]\((?:<([^>]+)>|([^)\s]+))\)/g;

/** Pulls the images out of the markdown so they can be laid out next to the text. */
const splitImages = (markdown: string) => {
    const images: { src: string; alt: string }[] = [];
    const text = markdown.replace(IMAGE_RE, (_, alt, bracketed, plain) => {
        const src = bracketed || plain;
        images.push({ src: src.startsWith('http') ? src : `./assets/${src}`, alt });
        return '';
    });
    return { text, images };
};

/** Renders "[label](url)" inside plain frontmatter strings as real links. */
const InlineText: React.FC<{ text: string }> = ({ text }) => {
    const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
    return (
        <>
            {parts.map((part, i) => {
                const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
                return match ? (
                    <a key={i} href={match[2]}>
                        {stripProtocol(match[1])}
                    </a>
                ) : (
                    <React.Fragment key={i}>{part}</React.Fragment>
                );
            })}
        </>
    );
};

const PrintFile: React.FC<{ file: FileContent; name: string }> = ({ file, name }) => {
    const { frontmatter, content } = file;
    const { text, images } = splitImages(content || '');
    const hasText = text.trim().length > 0;
    const meta = Object.entries(frontmatter || {}).filter(
        ([key, value]) => !['timeline', 'cta', 'name'].includes(key) && value != null,
    );
    const timeline: TimelineItem[] = Array.isArray(frontmatter?.timeline) ? frontmatter.timeline : [];

    const metaBlock = meta.length > 0 && (
        <dl className="pv-meta">
            {meta.map(([key, value]) => (
                <div key={key} className="pv-meta-row">
                    <dt>{key}:</dt>
                    <dd>
                        {Array.isArray(value) ? (
                            value.map((item, i) => (
                                <span key={i} className="pv-chip">
                                    {String(item)}
                                </span>
                            ))
                        ) : key === 'link' ? (
                            <a href={String(value)}>{stripProtocol(String(value))}</a>
                        ) : (
                            String(value)
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    );

    return (
        <article className={`pv-file ${timeline.length > 0 ? 'pv-file--timeline' : ''}`}>
            {hasText || images.length > 0 ? (
                <div className={images.length > 0 ? 'pv-split' : undefined}>
                    <div className="pv-text">
                        <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                                h1: ({ children }) => (
                                    <h3 className="pv-h1">
                                        <span className="pv-hash">#</span>
                                        {children}
                                    </h3>
                                ),
                                h2: ({ children }) => (
                                    <h4 className="pv-h2">
                                        <span className="pv-hash">##</span>
                                        {children}
                                    </h4>
                                ),
                                h3: ({ children }) => (
                                    <h5 className="pv-h2">
                                        <span className="pv-hash">###</span>
                                        {children}
                                    </h5>
                                ),
                            }}
                        >
                            {text}
                        </ReactMarkdown>
                        {metaBlock}
                    </div>
                    {images.length > 0 && (
                        <div className="pv-images">
                            {images.map((img, i) => (
                                <img key={i} src={img.src} alt={img.alt} />
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                // Files without body text (jobs, education) get their file name as heading
                <h3 className="pv-h1 pv-h1--file">
                    <span className="pv-hash">#</span>
                    {name.replace(/\.md$/, '')}
                </h3>
            )}

            {timeline.length > 0 && (
                <ol className="pv-timeline">
                    {timeline.map((item, i) => (
                        <li key={i} className="pv-timeline-item">
                            <div className="pv-timeline-date">{item.date}</div>
                            <div className="pv-timeline-body">
                                <div className="pv-timeline-title">{item.title}</div>
                                <div className="pv-timeline-where">
                                    {[item.institution, item.location].filter(Boolean).join(' · ')}
                                </div>
                                {Array.isArray(item.details) && (
                                    <ul>
                                        {item.details.map((detail: string, j: number) => (
                                            <li key={j}>
                                                <InlineText text={detail} />
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
            )}

            {!hasText && images.length === 0 && metaBlock}
        </article>
    );
};

export const PrintView: React.FC<{ nodes: ContentNode[] }> = ({ nodes }) => {
    const { language } = useLanguage();
    const lang: Lang = language;
    const labels = LABELS[lang];
    const allFiles = flattenFiles(nodes);
    const used = new Set<string>();

    const sections = PRINT_SECTIONS.map((section) => {
        const files = section.files.flatMap((pattern) =>
            allFiles.filter((file) => {
                const matches = pattern.endsWith('/*') ? file.folder === pattern.slice(0, -2) : file.path === pattern;
                if (!matches || used.has(file.path)) return false;
                used.add(file.path);
                return true;
            }),
        );
        return { title: section.title[lang], files, pageBreak: section.pageBreak };
    }).filter((section) => section.files.length > 0);

    // Anything not covered by PRINT_SECTIONS: one extra section per folder.
    for (const file of allFiles) {
        if (used.has(file.path)) continue;
        const title = file.folder || file.node.name.replace(/\.md$/, '');
        let section = sections.find((s) => s.title === title && s.pageBreak === undefined);
        if (!section) {
            section = { title, files: [], pageBreak: undefined };
            sections.push(section);
        }
        section.files.push(file);
    }

    const resolve = (node: FileNode) =>
        node.translations[lang] || node.translations['de'] || Object.values(node.translations)[0];

    return (
        <div className="print-view" lang={lang}>
            <header className="pv-header">
                <div className="pv-name">tobias hinderling</div>
                <div className="pv-header-links">
                    {LINKS.map((link) => (
                        <a key={link.url} href={link.url}>
                            {stripProtocol(link.url)}
                        </a>
                    ))}
                </div>
            </header>

            {sections.map((section) => (
                <section
                    key={section.title}
                    className={`pv-section ${section.pageBreak ? 'pv-section--break' : ''}`}
                >
                    <h2 className="pv-section-title">
                        <span>{section.title}</span>
                    </h2>
                    {section.files.map((file) => (
                        <PrintFile key={file.path} file={resolve(file.node)} name={file.node.name} />
                    ))}
                </section>
            ))}

            <section className="pv-section pv-links">
                <h2 className="pv-section-title">
                    <span>{labels.links}</span>
                </h2>
                <p className="pv-links-intro">{labels.linksIntro}</p>
                <div className="pv-qr-grid">
                    {LINKS.map((link) => (
                        <a key={link.url} href={link.url} className="pv-qr">
                            <QRCodeSVG value={link.url} size={120} level="M" bgColor="#ffffff" fgColor="#1c1917" />
                            <span className="pv-qr-text">
                                <span className="pv-qr-label">{link.label[lang]}</span>
                                <span className="pv-qr-url">{stripProtocol(link.url)}</span>
                            </span>
                        </a>
                    ))}
                </div>
            </section>
        </div>
    );
};

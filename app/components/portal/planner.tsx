import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { BLOCK_TEXT, productionBlocks } from '~/domain/order-stage';
import { freePlaces, planCost, planSheets, type Sheet, type TemplateSlug } from '~/domain/sheets';
import { makeSheetPdf } from '~/lib/make-sheets';
import { newUuid } from '~/lib/new-id';
import { saveFile } from '~/lib/save-file';
import { usePrintFiles } from '~/lib/use-print-files';
import type { Order } from '~/owner/orders';
import { fileOf, freeStrip, piecesOf, type PrintFile, type PrintPiece, type SetFile } from '~/owner/pieces';
import { DownloadIcon } from '../icons';
import { Act } from './act';
import styles from './planner.module.css';
import { SheetView } from './sheet-view';

export interface Template {
  slug: TemplateSlug;
  name: string;
  on: boolean;
  cost: number;
}
interface PlannerProps {
  orders: readonly Order[];
  files: readonly PrintFile[];
  setFiles: readonly SetFile[];
  templates: readonly Template[];
  margin: number;
  links: Record<string, string>;
  today: string;
}

/** A, B, … Z, AA, AB, … */
const letterOf = (index: number): string => (index < 26 ? '' : letterOf(Math.floor(index / 26) - 1)) + String.fromCharCode(65 + (index % 26));
const count = (many: number, one: string, more = `${one}s`) => `${many} ${many === 1 ? one : more}`;

/** Pieces of one order on one sheet, with the same ones counted. */
function linesOf(sheet: Sheet<PrintPiece>) {
  const orders = new Map<string, Map<string, number>>();
  for (const { piece } of sheet.places) {
    if (!piece) continue;
    const labels = orders.get(piece.order) ?? new Map<string, number>();
    labels.set(piece.label, (labels.get(piece.label) ?? 0) + 1);
    orders.set(piece.order, labels);
  }
  return [...orders].map(([order, labels]) => ({ order, labels: [...labels].map(([label, many]) => (many > 1 ? `${many} × ${label}` : label)) }));
}

export function Planner({ orders, files, setFiles, templates, margin, links, today }: PlannerProps) {
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [strips, setStrips] = useState<ReadonlySet<string>>(new Set());
  const [short, setShort] = useState(false);
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const ready = orders.filter((order) => productionBlocks(order).length === 0);
  const waiting = orders.filter((order) => productionBlocks(order).length > 0);
  const chosen = ready.filter(({ id }) => !left.has(id));
  const key = JSON.stringify([chosen.map(({ id }) => id), [...strips], short]);

  const pieces = chosen.flatMap((order) => piecesOf(order, files, setFiles));
  const sheets = planSheets([...pieces, ...chosen.filter(({ id }) => strips.has(id)).flatMap((order) => freeStrip(order) ?? [])], { margin, shortA3: short });
  const slimPlaces = sheets.reduce((sum, { places }) => sum + places.filter(({ kind }) => kind === 'slim').length, 0);
  const canHaveStrip = slimPlaces > 0 ? chosen.filter((order) => freeStrip(order)) : [];
  const costs = Object.fromEntries(templates.map(({ slug, cost }) => [slug, cost])) as Record<TemplateSlug, number>;
  const nameOf = (slug: TemplateSlug) => templates.find((template) => template.slug === slug)?.name ?? slug;

  const needed = [...new Map(pieces.flatMap((piece) => { const file = fileOf(piece); return file ? [[file.sha256, file] as const] : []; })).values()];
  const unknown = [...new Set(pieces.flatMap(({ art }) => (art.from === 'file' && !art.file ? [art.title] : [])))];
  // The files of a set are told to the shop by a program on the owner's computer, not on the page of the print files
  const sets = new Set(chosen.flatMap(({ items }) => items.filter(({ kind }) => kind === 'set').map(({ title }) => title)));
  const [unknownSets, unknownDesigns] = [unknown.filter((title) => sets.has(title)), unknown.filter((title) => !sets.has(title))];
  const { found, missing, wrong, checking, problem: folderProblem, look } = usePrintFiles(needed);
  const letter = (id: string) => letterOf(ready.findIndex((order) => order.id === id));
  const complete = (sheet: Sheet<PrintPiece>) => sheet.places.every(({ piece }) => !piece || piece.art.from !== 'file' || (piece.art.file && found.has(piece.art.file.sha256)));
  const allComplete = sheets.length > 0 && sheets.every(complete);
  const nameOfSheet = (index: number) => `${today} sheet ${index + 1} of ${sheets.length}, ${nameOf(sheets[index]!.template)}`;
  const savedId = (index: number) => `${key} ${index}`;
  const allSaved = sheets.length > 0 && sheets.every((_, index) => saved.has(savedId(index)));

  const toggle = (set: ReadonlySet<string>, change: (next: ReadonlySet<string>) => void, id: string) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    change(next);
  };

  async function save(indexes: readonly number[]) {
    setProblem(null);
    try {
      for (const index of indexes) {
        setBusy(`Making sheet ${index + 1} of ${sheets.length}…`);
        saveFile(await makeSheetPdf(sheets[index]!, nameOfSheet(index), found, links), `${nameOfSheet(index)}.pdf`);
        setSaved((before) => new Set([...before, savedId(index)]));
      }
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <section aria-labelledby="which-title" className={styles.which}>
        <h2 id="which-title">Orders</h2>
        <ul>
          {ready.map((order) => (
            <li key={order.id}>
              <label>
                <input type="checkbox" checked={!left.has(order.id)} onChange={() => toggle(left, setLeft, order.id)} />
                <strong>{letter(order.id)}</strong>
                <span>{order.reference} <span>{order.firstName}, {count(piecesOf(order, files, setFiles).length, 'piece')}</span></span>
              </label>
              <Link to={`/admin/orders/${order.reference}`}>Open<span className="visually-hidden"> {order.reference}</span></Link>
            </li>
          ))}
          {waiting.map((order) => (
            <li key={order.id} data-waiting="">
              <span className={styles.waits}>{order.reference} <span>{order.firstName}. {productionBlocks(order).map((block) => BLOCK_TEXT[block]).join(' ')}</span></span>
              <Link to={`/admin/orders/${order.reference}`}>Open<span className="visually-hidden"> {order.reference}</span></Link>
            </li>
          ))}
        </ul>
        {templates.some(({ slug, on }) => slug === 'a3Short' && on) && (
          <label className={styles.option}><input type="checkbox" checked={short} onChange={() => setShort(!short)} />Print A3 posters 280 mm wide, with wide strips beside them</label>
        )}
        {canHaveStrip.length > 0 && (
          <fieldset className={styles.free}>
            <legend>Free slim strips</legend>
            <p>{count(slimPlaces, 'space')} beside the A3 posters. Fill one with four photos of an order, as a gift.</p>
            {canHaveStrip.map((order) => (
              <label key={order.id}>
                <input type="checkbox" checked={strips.has(order.id)} disabled={!strips.has(order.id) && freePlaces(sheets, 'slim') === 0} onChange={() => toggle(strips, setStrips, order.id)} />
                {letter(order.id)}, {order.firstName}
              </label>
            ))}
          </fieldset>
        )}
      </section>

      <section aria-labelledby="sheets-title" className={styles.plan}>
        <h2 id="sheets-title" className={styles.sum}>
          <strong>{count(sheets.length, 'sheet')}</strong> {formatRupees(planCost(sheets, costs))}
        </h2>
        {sheets.length > 0 && (
          <div className={styles.steps}>
            <p>
              {[...new Set(sheets.map(({ template }) => template))].map((template) => `${sheets.filter((sheet) => sheet.template === template).length} × ${nameOf(template)}`).join(', ')}.
              {' '}{count(freePlaces(sheets, 'card'), 'free card space')} left.
            </p>
            {unknownSets.length > 0 && <Trouble>No print file is known for {unknownSets.join(', ')}. Run “npm run upload-catalogue -- --print-files” on your computer.</Trouble>}
            {unknownDesigns.length > 0 && <Trouble>No print file is known for {unknownDesigns.join(', ')}. <Link to="/admin/files">Add print files</Link></Trouble>}
            {wrong.length > 0 && <Trouble>{wrong.join(', ')} {wrong.length === 1 ? 'is' : 'are'} in the folder, but not the version the portal knows. It is not printed. <Link to="/admin/files">Update print files</Link></Trouble>}
            {(problem ?? folderProblem) && <Trouble>{problem ?? folderProblem}</Trouble>}
            <div className={styles.buttons}>
              {missing.length > 0 && (
                <label className={`button ${styles.folder}`}>
                  {checking ? 'Checking the files…' : found.size > 0 ? 'Choose another folder' : 'Choose your print folder'}
                  <input type="file" multiple disabled={checking} {...{ webkitdirectory: '' }} onChange={(event) => { void look([...(event.target.files ?? [])]); event.target.value = ''; }} />
                </label>
              )}
              {missing.length === 0 && (
                <button type="button" className={allSaved ? 'button button-quiet' : 'button'} disabled={!allComplete || busy !== null} onClick={() => save(sheets.map((_, index) => index))}>
                  {busy ?? (allSaved ? 'Save the PDFs again' : `Save ${sheets.length === 1 ? 'the PDF' : `all ${sheets.length} PDFs`}`)}
                </button>
              )}
              {allSaved && (
                <PrintedForm
                  key={key}
                  orders={chosen.map(({ id }) => id)}
                  sheets={sheets.map((sheet) => ({
                    template: sheet.template,
                    pieces: linesOf(sheet).map(({ order, labels }) => ({ order: chosen.find(({ id }) => id === order)!.reference, labels })),
                  }))}
                />
              )}
              <button type="button" className={styles.list} onClick={() => window.print()}>Print the cutting list</button>
            </div>
            <p className={styles.help} role="status">
              {missing.length > 0 ? `${count(missing.length, 'print file')} to find: ${missing.slice(0, 4).map(({ name }) => name).join(', ')}${missing.length > 4 ? ' and more' : ''}. Nothing is uploaded.`
                : allSaved ? `“They are printed” moves ${count(chosen.length, 'order')} to “In production” and counts the sheets as printed today.`
                : 'Print at actual size, 100%, on 330.2 × 482.6 mm. Do not let the printer fit the page.'}
            </p>
          </div>
        )}
        <ol className={styles.sheets}>
          {sheets.map((sheet, index) => (
            <li key={index}>
              <SheetView sheet={sheet} links={links} letter={letter} label={`Sheet ${index + 1}, ${nameOf(sheet.template)}`} />
              <div className={styles.about}>
                <h3>Sheet {index + 1}, {nameOf(sheet.template)}</h3>
                <button type="button" disabled={busy !== null || !complete(sheet)} onClick={() => save([index])}><DownloadIcon /><span className="visually-hidden">Save sheet {index + 1} as a PDF</span></button>
              </div>
              <ul>
                {linesOf(sheet).map(({ order, labels }) => (
                  <li key={order}><strong>{letter(order)}</strong><span>{chosen.find(({ id }) => id === order)?.reference}{labels.map((label) => <span key={label}>{label}</span>)}</span></li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

interface PrintedFormProps {
  orders: readonly string[];
  sheets: readonly { template: TemplateSlug; pieces: readonly { order: string; labels: readonly string[] }[] }[];
}
function PrintedForm({ orders, sheets }: PrintedFormProps) {
  // One plan is one print run, however often its button is pressed
  const [run] = useState(newUuid);
  return (
    <Act what="printed">
      {(sending) => (
        <>
          <input type="hidden" name="run" value={run} />
          <input type="hidden" name="orders" value={JSON.stringify(orders)} />
          <input type="hidden" name="sheets" value={JSON.stringify(sheets)} />
          <button type="submit" className="button" disabled={sending}>{sending ? 'Saving…' : 'They are printed'}</button>
        </>
      )}
    </Act>
  );
}

const Trouble = ({ children }: { children: ReactNode }) => <p role="alert" className={styles.trouble}>{children}</p>;

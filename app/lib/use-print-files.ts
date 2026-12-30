import { useState } from 'react';
import { fingerprint } from './read-file';

interface Needed {
  name: string;
  bytes: number;
  sha256: string;
}

/**
 * Finds print files in a folder the owner chose. A file counts only when its fingerprint is the one the
 * portal knows, so an edited or wrong file is never printed. Nothing is uploaded.
 */
export function usePrintFiles(needed: readonly Needed[]) {
  const [found, setFound] = useState<ReadonlyMap<string, File>>(new Map());
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const missing = needed.filter(({ sha256 }) => !found.has(sha256));

  async function look(files: readonly File[]) {
    setChecking(true);
    setProblem(null);
    try {
      const next = new Map(found);
      // Reading a file takes a moment, so only those of a size we look for are read
      const sizes = new Set(missing.map(({ bytes }) => bytes));
      for (const file of files.filter(({ size }) => sizes.has(size))) {
        const print = await fingerprint(file);
        if (missing.some(({ sha256 }) => sha256 === print)) next.set(print, file);
      }
      const names = new Set(files.map(({ name }) => name));
      setFound(next);
      setWrong(missing.filter(({ name, sha256 }) => !next.has(sha256) && names.has(name)).map(({ name }) => name));
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setChecking(false);
    }
  }
  return { found, missing, wrong, checking, problem, look };
}

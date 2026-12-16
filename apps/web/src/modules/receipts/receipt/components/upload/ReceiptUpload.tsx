'use client';

import { useState } from 'react';

import { Button, FileUpload, Text } from '@fintech/ui';

type ReceiptUploadProps = {
  /** Devolve `true` quando o lote foi aceito — aí a seleção é limpa. */
  onSubmit: (files: Array<File>) => Promise<boolean>;
};

export default function ReceiptUpload({ onSubmit }: ReceiptUploadProps) {
  const [files, setFiles] = useState<Array<File>>([]);

  const handleSend = async () => {
    const accepted = await onSubmit(files);
    if (accepted) {
      setFiles([]);
    }
  };

  return (
    <section className="min-w-0 rounded-2xl border border-[color:var(--app-border,#e2e8f0)] bg-[color:var(--app-surface,#ffffff)] p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-6">
        <Text>Total: {files.length}</Text>
        <FileUpload multiple value={files} onFilesChange={(next) => setFiles(next)} />
        <Button onClick={handleSend} disabled={files.length === 0}>
          form.action.send
        </Button>
      </div>
    </section>
  );
}

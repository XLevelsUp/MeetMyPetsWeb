"use client";

import { useEffect, useState } from "react";

import { DocumentCanvas } from "@/components/verifications/document-viewer";
import { rememberUnlockReason, UnlockReasonForm } from "@/components/verifications/unlock-reason-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { copy } from "@/config/admin";
import { useOpenBusinessDocument } from "@/hooks/use-business-review";

const text = copy.businessReview.pane;

// Opens one encrypted business document: asks for a reason (audited by the backend), then shows it with zoom and pan.
export function DocumentDialog({
  documentId,
  title,
  mimeType,
  open,
  onOpenChange,
  children,
}: {
  documentId: string;
  title: string;
  mimeType: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Accept / reject controls shown under the document.
  children?: React.ReactNode;
}) {
  const unlock = useOpenBusinessDocument(documentId);
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);

  // The unlocked copy lives only in browser memory and is released when the dialog closes.
  useEffect(() => {
    return () => {
      if (file) URL.revokeObjectURL(file.url);
    };
  }, [file]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setFile(null);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {file ? (
          <DocumentCanvas url={file.url} mimeType={file.type || mimeType} />
        ) : (
          <UnlockReasonForm
            id={`business-document-${documentId}`}
            title={text.openTitle}
            hint={text.openHint}
            submitLabel={copy.verifications.review.unlock.show}
            pendingLabel={copy.verifications.review.unlock.opening}
            quickReason={text.openQuick}
            isPending={unlock.isPending}
            error={unlock.isError ? unlock.error.message : null}
            onSubmit={(reason) =>
              unlock.mutate(reason, {
                onSuccess: (blob) => {
                  rememberUnlockReason(reason);
                  setFile({ url: URL.createObjectURL(blob), type: blob.type });
                },
              })
            }
            className="min-h-72 rounded-lg border border-dashed p-6"
          />
        )}
        {children}
      </DialogContent>
    </Dialog>
  );
}

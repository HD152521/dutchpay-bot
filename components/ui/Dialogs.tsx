"use client";

import { useId, useState } from "react";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      initialFocus="[data-cancel]"
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose} data-cancel>
            취소
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            className="flex-1"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {null}
    </Sheet>
  );
}

interface PromptDialogProps {
  open: boolean;
  title: string;
  label: string;
  initialValue: string;
  maxLength: number;
  placeholder?: string;
  confirmLabel?: string;
  validate?: (value: string) => string | null;
  onSubmit: (value: string) => void;
  onClose: () => void;
}

export function PromptDialog(props: PromptDialogProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.title}>
      {props.open && <PromptBody key={props.initialValue} {...props} />}
    </Sheet>
  );
}

function PromptBody({
  label,
  initialValue,
  maxLength,
  placeholder,
  confirmLabel = "저장",
  validate,
  onSubmit,
  onClose,
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = value.trim();
        const message = !trimmed ? "한 글자 이상 입력해주세요" : (validate?.(trimmed) ?? null);
        if (message) {
          setError(message);
          return;
        }
        onSubmit(trimmed);
        onClose();
      }}
      className="pb-2"
    >
      <label htmlFor={inputId} className="mb-2 block text-sm font-medium text-sub">
        {label}
      </label>
      <input
        id={inputId}
        data-autofocus
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        onFocus={(e) => e.target.select()}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        enterKeyHint="done"
        className={`h-14 w-full rounded-2xl bg-field px-4 text-[17px] outline-none ring-2 transition placeholder:text-muted focus:bg-white ${
          error ? "ring-danger" : "ring-transparent focus:ring-brand-bright"
        }`}
      />
      <div className="mt-2 flex min-h-5 justify-between text-sm">
        <p id={errorId} className="text-danger" role={error ? "alert" : undefined}>
          {error}
        </p>
        <span className="tabular text-muted" aria-hidden>
          {value.length}/{maxLength}
        </span>
      </div>
      <Button type="submit" className="mt-4 w-full">
        {confirmLabel}
      </Button>
    </form>
  );
}

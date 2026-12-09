import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui';
import { useToast } from '@/hooks';
import { useAppSelector } from '@/store';
import { speak, stopSpeaking, ttsSupported } from '@/lib/tts';

type Props = {
  text: string;
  preface?: string;
  /** Хуудас нээгдэхэд шууд уншиж эхэлнэ (жишээ нь өмнөх зүйлээс үргэлжлэх үед). */
  autoStart?: boolean;
  /** Бүтэн уншиж дууссан үед л дуудагдана (зогсоох, алдаа үед биш). */
  onFinished?: () => void;
  /** Хэрэглэгч «Зогс» дарсан үед. */
  onStop?: () => void;
};

export function SpeakButton({ text, preface, autoStart, onFinished, onStop }: Props) {
  const toast = useToast();
  const rate = useAppSelector((s) => s.ui.reader.ttsRate);
  const [speaking, setSpeaking] = useState(false);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  const start = () => {
    let failed = false;
    setSpeaking(true);
    speak(
      text,
      rate,
      () => {
        setSpeaking(false);
        if (!failed) onFinishedRef.current?.();
      },
      {
        preface,
        onInfo: (message) => toast('info', message),
        onError: (message) => {
          failed = true;
          setSpeaking(false);
          toast('error', message);
        }
      }
    );
  };

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    if (autoStart && text.trim() && ttsSupported()) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!ttsSupported() || !text.trim()) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={speaking ? 'Уншихыг зогсоох' : 'Монголоор унших'}
      onClick={() => {
        if (speaking) {
          stopSpeaking();
          setSpeaking(false);
          onStop?.();
          return;
        }
        start();
      }}
      icon={speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
    >
      {speaking ? 'Зогс' : 'Унших'}
    </Button>
  );
}

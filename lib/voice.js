const FORMATS = ['audio/ogg;codecs=opus', 'audio/wav'];
const FRAME_MS = 250;
const LIMIT_MS = 26000;

export function recordVoice({ lang, phrases, context, onPhase, onResult, onError }) {
  let closed = false;
  let finishing = false;
  let timer;
  let microphone;
  let recorder;
  let writer;
  let writerDraining = false;
  let recognition;
  let queue = Promise.resolve();
  let buffered = 0;
  const partials = [];
  const finalParts = [];

  function releaseMic() {
    if (microphone) microphone.getTracks().forEach((track) => track.stop());
    microphone = null;
  }
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch (_) {}
    }
    releaseMic();
    if (writer && !writerDraining) writer.abort().catch(() => {});
    if (recognition) {
      try { recognition.abort(); } catch (_) {}
    }
  }
  function fail(message) {
    if (closed) return;
    close();
    onError(message);
  }
  function finish() {
    if (closed) return;
    const finalText = finalParts.filter(Boolean).join(' ').trim();
    const text = (finalText || partials.filter(Boolean).join(' ')).trim();
    close();
    if (text) onResult(text.slice(0, 420));
    else onError('No speech recognized. Try again or type what you said.');
  }
  function saveResult(event) {
    if (closed) return;
    for (let i = event.resultIndex || 0; i < event.results.length; i++) {
      const item = event.results[i];
      const transcript = item[0] && item[0].transcript;
      if (!transcript) continue;
      partials[i] = transcript;
      if (item.isFinal) finalParts[i] = transcript;
    }
  }
  function stop() {
    if (closed || finishing) return;
    finishing = true;
    onPhase('Transcribing…');
    clearTimeout(timer);
    timer = setTimeout(() => fail('Speech recognition timed out. Try again or type your answer.'), 7500);
    try {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      else if (recognition) recognition.stop();
      else fail('The microphone was not ready. Please try again.');
    } catch (_) {
      fail('Could not finish recording. Please try again.');
    }
  }
  function simple() {
    const Speech = typeof SpeechRecognition === 'undefined' ? null : SpeechRecognition;
    if (!Speech) throw new Error('Microphone recognition is unavailable here. Use Type or a guided example.');
    recognition = new Speech();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.onresult = saveResult;
    recognition.onend = finish;
    recognition.onerror = () => fail('Speech recognition failed. Check microphone access or use Type.');
    recognition.start();
    onPhase('Listening… tap Done when ready.');
    clearTimeout(timer);
    timer = setTimeout(stop, LIMIT_MS);
  }
  async function start() {
    if (typeof SpeechRecognitionSession === 'undefined' || typeof MediaRecorder === 'undefined'
      || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      simple();
      return;
    }
    let capabilities;
    try { capabilities = await SpeechRecognitionSession.getCapabilities(); } catch (_) {}
    if (closed) return;
    const mimeType = capabilities && FORMATS.find((format) => MediaRecorder.isTypeSupported(format)
      && capabilities.audioFormats.some((entry) => entry.mimeType.toLowerCase() === format));
    if (!mimeType) {
      simple();
      return;
    }
    const session = new SpeechRecognitionSession({
      lang, audio: { mimeType }, interimResults: capabilities.interimResults,
      phrases: capabilities.phrases ? phrases.map((phrase) => ({ phrase, boost: 2 })) : undefined,
    });
    session.onresult = saveResult;
    session.onerror = () => fail('Speech recognition failed. Try again or use Type.');
    session.onend = finish;
    if (context && capabilities.contextUpdates) await session.updateContext([{ role: 'assistant', text: context }]);
    if (closed) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
    if (closed) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    microphone = stream;
    recorder = new MediaRecorder(stream, { mimeType });
    writer = session.audio.getWriter();
    recorder.ondataavailable = (event) => {
      const blob = event.data;
      if (closed || !blob.size) return;
      buffered += blob.size;
      if (buffered > 256000) {
        fail('Speech upload is too slow. Please try again.');
        return;
      }
      queue = queue.then(async () => {
        if (!closed) await writer.write(blob);
        buffered -= blob.size;
      }).catch(() => fail('Speech upload failed. Please try again.'));
    };
    recorder.onerror = () => fail('Recording failed. Check microphone access.');
    recorder.onstop = async () => {
      releaseMic();
      if (closed) return;
      try {
        await queue;
        if (!closed) {
          writerDraining = true;
          await writer.close();
        }
      } catch (_) {
        fail('Speech recognition could not finish. Try again or use Type.');
      }
    };
    recorder.start(FRAME_MS);
    onPhase('Listening… tap Done when ready.');
    clearTimeout(timer);
    timer = setTimeout(stop, LIMIT_MS);
  }
  timer = setTimeout(() => fail('Could not open the microphone. Check access or use Type.'), 8500);
  Promise.resolve().then(start).catch(() => fail('Could not start recognition. Check microphone access or use Type.'));
  return { close, stop };
}

export function speakEnglish(text) {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') {
    throw new Error('Read-aloud is not available here.');
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = 'English_Trustworthy_Man';
  speechSynthesis.speak(utterance, 'immediate');
}

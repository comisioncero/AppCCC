import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob as GenaiBlob } from "@google/genai";
import { Tab } from './types';
import { getDetailedAnalysis, generateAffirmation } from './services/geminiService';

// Helper function to encode audio data
function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// ==== ICON COMPONENTS ====
const SparkleIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}><path fillRule="evenodd" d="M9 4.5a.75.75 0 0 1 .721.544l.813 2.846a3.75 3.75 0 0 0 2.84 2.84l2.846.813a.75.75 0 0 1 0 1.442l-2.846.813a3.75 3.75 0 0 0-2.84 2.84l-.813 2.846a.75.75 0 0 1-1.442 0l-.813-2.846a3.75 3.75 0 0 0-2.84-2.84l-2.846-.813a.75.75 0 0 1 0-1.442l2.846.813a3.75 3.75 0 0 0 2.84-2.84l.813-2.846A.75.75 0 0 1 9 4.5ZM18 1.5a.75.75 0 0 1 .728.568l.258 1.036a6 6 0 0 0 4.355 4.355l1.036.258a.75.75 0 0 1 0 1.456l-1.036.258a6 6 0 0 0-4.355 4.355l-.258 1.036a.75.75 0 0 1-1.456 0l-.258-1.036a6 6 0 0 0-4.355-4.355l-1.036-.258a.75.75 0 0 1 0-1.456l1.036-.258a6 6 0 0 0 4.355-4.355l.258-1.036A.75.75 0 0 1 18 1.5ZM16.5 15a.75.75 0 0 1 .712.558l.121.484a3 3 0 0 0 2.176 2.176l.484.121a.75.75 0 0 1 0 1.424l-.484.121a3 3 0 0 0-2.176 2.176l-.121.484a.75.75 0 0 1-1.424 0l-.121-.484a3 3 0 0 0-2.176-2.176l-.484-.121a.75.75 0 0 1 0-1.424l.484.121a3 3 0 0 0 2.176-2.176l.121.484A.75.75 0 0 1 16.5 15Z" clipRule="evenodd" /></svg>
);
const MicIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M12 18.75a6 6 0 0 0 6-6v-1.5a6 6 0 0 0-12 0v1.5a6 6 0 0 0 6 6Z" /><path d="M12 5.25a.75.75 0 0 1 .75.75v3a.75.75 0 0 1-1.5 0v-3a.75.75 0 0 1 .75-.75Z" /><path d="M8.25 10.875a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M12 11.25a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M15.75 10.875a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M12 12.75a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M10.125 12.375a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M13.875 12.375a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M10.125 13.875a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M12 14.25a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /><path d="M13.875 13.875a.75.75 0 0 1 .75.75v.001a.75.75 0 0 1-1.5 0v-.001a.75.75 0 0 1 .75-.75Z" /></svg>
);
const StopIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}><path fillRule="evenodd" d="M4.5 7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3-3h-9a3 3 0 0 1-3-3v-9Z" clipRule="evenodd" /></svg>
);

// ==== MODULE COMPONENTS ====

const VagusNerveActivation: React.FC = () => {
    const [step, setStep] = useState(0);
    const [timer, setTimer] = useState(0);
    const [isActive, setIsActive] = useState(false);
    const intervalRef = useRef<number | null>(null);

    const steps = [
        { title: "Preparación: Postura de Rendición Activa", duration: 0, description: "Siéntese en el borde de una silla, pies firmes en el suelo, codos sobre las rodillas y deje caer la cabeza. Esta postura activa el reflejo de inmersión, preparando su sistema nervioso. Presione 'Iniciar' cuando esté listo." },
        { title: "Ciclo 1: El Despertar Vagal", duration: 19, description: "Inhala por la nariz (4s), llenando el abdomen. Mantén la respiración y traga una vez para activar el nervio vago (7s). Exhala por la boca con un zumbido grave y continuo 'buu' (8s) para alinear tu frecuencia con el universo." },
        { title: "Ciclo 2: El Calibrador de Presión", duration: 19, description: "Inhala presionando la lengua contra el paladar y contrayendo el perineo para crear un circuito de energía (4s). Mantén esta tensión (7s). Exhala soltando todo (8s). El contraste es clave para la plasticidad nerviosa." },
        { title: "Ciclo 3: La Codificación de la Manifestación", duration: 19, description: "Inhala visualizando intensamente tu deseo ya cumplido, sintiendo la emoción en tu cuerpo (4s). Mantén la imagen y traga para anclarla en tu sistema nervioso (7s). Exhala imaginando que esta energía se expande como una onda vibracional (8s)." },
        { title: "Ciclo 4: El Sello de Integración", duration: 19, description: "Realiza un último ciclo para consolidar tu nuevo estado. Inhala profundamente (4s). Mantén con la lengua presionada y el perineo contraído, y traga una vez más (7s). Exhala y déjalo todo ir, buscando el silencio interior (8s)." },
        { title: "Completado", duration: 0, description: "Ritual completado. Permanezca en silencio y observe sus sensaciones. Levántese lentamente." },
    ];
    
    const startTimer = () => {
        if (step < steps.length - 1) {
            setIsActive(true);
            setTimer(steps[step + 1].duration);
        }
    };

    useEffect(() => {
        if (isActive && timer > 0) {
            intervalRef.current = window.setInterval(() => {
                setTimer((prev) => prev - 1);
            }, 1000);
        } else if (timer === 0 && isActive) {
            setIsActive(false);
            if(intervalRef.current) clearInterval(intervalRef.current);
            if (step < steps.length - 1) {
                setStep(prev => prev + 1);
            }
        }
        return () => {
            if(intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [isActive, timer, step, steps.length]);

    const handleStart = () => {
        setStep(1);
        setIsActive(true);
        setTimer(steps[1].duration);
    };

    const handleReset = () => {
        setIsActive(false);
        if(intervalRef.current) clearInterval(intervalRef.current);
        setStep(0);
        setTimer(0);
    };

    const currentStep = steps[step];
    
    let phase = '';
    let phaseTime = 0;
    if (step > 0 && step < 5 && isActive) {
        const elapsed = currentStep.duration - timer;
        if (elapsed < 4) {
            phase = 'Inhalar';
            phaseTime = 4 - elapsed;
        } else if (elapsed < 11) {
            phase = 'Mantener';
            phaseTime = 11 - elapsed;
        } else {
            phase = 'Exhalar';
            phaseTime = 19 - elapsed;
        }
    }

    return (
        <div className="flex flex-col items-center justify-center p-4 md:p-8 text-center text-stone-200 h-full">
            <h2 className="text-3xl md:text-4xl font-bold text-teal-300 mb-4">{currentStep.title}</h2>
            <p className="text-lg md:text-xl text-stone-300 max-w-2xl mb-8">{currentStep.description}</p>
            
            {step > 0 && step < 5 && (
                <div className="relative w-48 h-48 md:w-64 md:h-64 mb-8">
                    <svg className="w-full h-full" viewBox="0 0 100 100">
                        <circle className="text-stone-700" strokeWidth="5" stroke="currentColor" fill="transparent" r="45" cx="50" cy="50" />
                        <circle 
                            className="text-teal-400"
                            strokeWidth="5" 
                            strokeLinecap="round" 
                            stroke="currentColor" 
                            fill="transparent" 
                            r="45" 
                            cx="50" 
                            cy="50"
                            style={{
                                strokeDasharray: 2 * Math.PI * 45,
                                strokeDashoffset: (2 * Math.PI * 45) * (1 - timer / currentStep.duration),
                                transition: 'stroke-dashoffset 1s linear'
                            }}
                        />
                    </svg>
                    <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center">
                        <span className="text-5xl md:text-7xl font-mono text-white">{timer}</span>
                        {isActive && <span className="text-xl text-teal-300 mt-2">{phase} ({phaseTime}s)</span>}
                    </div>
                </div>
            )}

            <div className="flex space-x-4">
                {step === 0 && <button onClick={handleStart} className="px-8 py-3 bg-teal-600 hover:bg-teal-500 rounded-lg text-white font-bold transition-all text-xl">Iniciar Ritual</button>}
                {step > 0 && <button onClick={handleReset} className="px-8 py-3 bg-rose-700 hover:bg-rose-600 rounded-lg text-white font-bold transition-all text-xl">Reiniciar</button>}
                {step > 0 && !isActive && step < steps.length - 1 && <button onClick={startTimer} className="px-8 py-3 bg-teal-600 hover:bg-teal-500 rounded-lg text-white font-bold transition-all text-xl">Siguiente Ciclo</button>}
            </div>
        </div>
    );
};

const DiagnosisModule: React.FC = () => {
    const [answers, setAnswers] = useState<string[]>(['', '', '']);
    const [result, setResult] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const questions = [
        "Describe tu estado mental típico: ¿Te sientes más a menudo enfocado y tranquilo, o disperso y ansioso?",
        "¿Cuál es tu experiencia con la meditación o prácticas de introspección? (p. ej., ninguna, principiante, regular, avanzada)",
        "¿En qué área de tu vida sientes un mayor estancamiento o bloqueo? (p. ej., relaciones, carrera, salud, creatividad)"
    ];

    const handleAnswerChange = (index: number, value: string) => {
        const newAnswers = [...answers];
        newAnswers[index] = value;
        setAnswers(newAnswers);
    };

    const handleAnalyze = async () => {
        if (answers.some(a => a.trim() === '')) {
            alert('Por favor, responde todas las preguntas.');
            return;
        }
        setIsLoading(true);
        setResult('');
        try {
            const analysis = await getDetailedAnalysis(answers);
            setResult(analysis);
        } catch (error) {
            console.error(error);
            setResult("Hubo un error al generar el análisis.");
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="p-4 md:p-8 text-stone-200">
            <h2 className="text-3xl font-bold text-teal-300 mb-6 text-center">Diagnóstico Inicial con Gemini Pro</h2>
            <div className="max-w-3xl mx-auto bg-stone-900/50 p-6 rounded-xl shadow-lg">
                {questions.map((q, i) => (
                    <div key={i} className="mb-6">
                        <label className="block text-lg text-stone-300 mb-2">{q}</label>
                        <textarea
                            value={answers[i]}
                            onChange={(e) => handleAnswerChange(i, e.target.value)}
                            rows={3}
                            className="w-full bg-stone-800 border border-stone-700 rounded-lg p-3 focus:ring-2 focus:ring-teal-500 focus:outline-none transition"
                        />
                    </div>
                ))}
                <button onClick={handleAnalyze} disabled={isLoading} className="w-full flex items-center justify-center px-6 py-3 bg-teal-600 hover:bg-teal-500 disabled:bg-stone-600 rounded-lg text-white font-bold transition-all text-lg">
                    {isLoading ? (
                        <>
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                            Analizando con Gemini Pro...
                        </>
                    ) : (
                        <>
                            <SparkleIcon className="w-6 h-6 mr-2" />
                            Obtener Análisis
                        </>
                    )}
                </button>
                {result && (
                    <div className="mt-8 p-4 bg-stone-800 rounded-lg border border-stone-700">
                        <h3 className="text-2xl font-bold text-teal-400 mb-4">Tu Análisis Personalizado</h3>
                        <pre className="text-stone-300 whitespace-pre-wrap font-sans">{result}</pre>
                    </div>
                )}
            </div>
        </div>
    );
};

const CoherenceModule: React.FC = () => {
     return (
        <div className="flex flex-col items-center justify-center p-4 md:p-8 text-center text-stone-200 h-full">
            <h2 className="text-3xl font-bold text-teal-300 mb-4">Coherencia Cardíaca-Cerebral (7Hz)</h2>
            <p className="text-lg text-stone-300 max-w-2xl mb-8">
                El corazón funciona como un oscilador que envía una onda rítmica al cerebro. Al respirar a un ritmo de ~6 ciclos por minuto (5s inhalar, 5s exhalar), tu sistema entra en resonancia a ~7-7.5 Hz, la misma frecuencia que el campo electromagnético de la Tierra. Usa este marcapasos visual para sincronizar tu respiración y alcanzar la coherencia.
            </p>
            <div className="relative w-64 h-64 flex items-center justify-center">
                <div className="absolute bg-teal-500/10 rounded-full animate-[pulse_10s_cubic-bezier(0.4,0,0.6,1)_infinite] w-full h-full"></div>
                <div className="absolute bg-teal-500/20 rounded-full animate-[pulse_10s_2.5s_cubic-bezier(0.4,0,0.6,1)_infinite] w-full h-full"></div>
                <div 
                    className="w-24 h-24 bg-teal-400 rounded-full shadow-2xl shadow-teal-500/50 flex items-center justify-center text-black/50 font-bold text-lg"
                    style={{ animation: 'breathe 10s ease-in-out infinite' }}
                >
                    <span className="inhale-text">Inhala</span>
                    <span className="exhale-text">Exhala</span>
                </div>
            </div>
             <style>{`
                @keyframes breathe {
                    0% { transform: scale(0.8); opacity: 0.7; }
                    50% { transform: scale(1.5); opacity: 1; }
                    100% { transform: scale(0.8); opacity: 0.7; }
                }
                .inhale-text, .exhale-text {
                    position: absolute;
                    opacity: 0;
                    animation: fadeText 10s ease-in-out infinite;
                }
                .exhale-text {
                    animation-delay: 5s;
                }
                 @keyframes fadeText {
                    0% { opacity: 0; }
                    25% { opacity: 1; }
                    50% { opacity: 0; }
                    100% { opacity: 0; }
                }
            `}</style>
             <p className="mt-8 text-sm text-stone-500">Nota: La medición de la frecuencia cardíaca a través del micrófono no es implementada. Concéntrate en la respiración guiada para sentir la resonancia.</p>
        </div>
    );
};

const ManifestationModule: React.FC = () => {
    const [desire, setDesire] = useState('');
    const [affirmation, setAffirmation] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleGenerateAffirmation = async () => {
        if (desire.trim() === '') {
            alert("Por favor, describe tu deseo.");
            return;
        }
        setIsLoading(true);
        setAffirmation('');
        try {
            const result = await generateAffirmation(desire);
            setAffirmation(result);
        } catch (error) {
            console.error(error);
            setAffirmation('Error al generar la afirmación.');
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="p-4 md:p-8 text-stone-200">
            <h2 className="text-3xl font-bold text-teal-300 mb-6 text-center">Técnicas de Manifestación (Focus 12)</h2>
            <div className="grid md:grid-cols-2 gap-8 max-w-6xl mx-auto">
                {/* Text guides */}
                <div className="bg-stone-900/50 p-6 rounded-xl shadow-lg">
                    <h3 className="text-2xl font-bold text-teal-400 mb-4">Guías de Visualización</h3>
                    <div className="space-y-6 text-stone-300">
                        <div>
                            <h4 className="font-semibold text-lg text-teal-300">Patronamiento Holográfico:</h4>
                            <p>Usa tu conciencia para lograr tus objetivos. Crea un holograma mental de tu objetivo ya cumplido, con el mayor detalle posible. Al proyectar este patrón en el universo holográfico, estableces las bases para su realización en tu realidad física.</p>
                        </div>
                        <div>
                            <h4 className="font-semibold text-lg text-teal-300">Respiración de Color:</h4>
                            <p>Una técnica de sanación que utiliza la visualización de colores para restaurar y equilibrar los flujos de energía de tu cuerpo. Inhala un color que represente sanación y exhala el que represente lo que quieres soltar, alterando el patrón de resonancia de tu campo electromagnético.</p>
                        </div>
                        <div>
                            <h4 className="font-semibold text-lg text-teal-300">Mapa del Cuerpo Vivo:</h4>
                            <p>Una técnica de autosanación dirigida. Visualiza flujos de energía de colores específicos saliendo de tu conciencia y dirigiéndolos a áreas o sistemas concretos de tu cuerpo para restaurar su equilibrio y vitalidad.</p>
                        </div>
                    </div>
                </div>

                {/* Affirmation Generator */}
                <div className="bg-stone-900/50 p-6 rounded-xl shadow-lg flex flex-col">
                    <h3 className="text-2xl font-bold text-teal-400 mb-4">Crea tu Afirmación Inexpugnable</h3>
                    <p className="text-stone-400 mb-4">Transforma tu deseo en una afirmación poderosa en tiempo presente. La palabra "inexpugnable" la protege de la duda del subconsciente.</p>
                    <div className="space-y-4 flex-grow flex flex-col">
                        <textarea
                            value={desire}
                            onChange={(e) => setDesire(e.target.value)}
                            placeholder="Escribe aquí tu deseo. Por ejemplo: 'Quiero tener más confianza en mí mismo'"
                            rows={4}
                            className="w-full bg-stone-800 border border-stone-700 rounded-lg p-3 focus:ring-2 focus:ring-teal-500 focus:outline-none transition"
                        />
                        <button onClick={handleGenerateAffirmation} disabled={isLoading} className="w-full flex items-center justify-center px-6 py-3 bg-teal-600 hover:bg-teal-500 disabled:bg-stone-600 rounded-lg text-white font-bold transition-all text-lg">
                             {isLoading ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                    Creando afirmación...
                                </>
                             ) : (
                                <>
                                 <SparkleIcon className="w-6 h-6 mr-2" />
                                 Generar Afirmación
                                </>
                             )}
                        </button>
                        {affirmation && (
                            <div className="mt-4 p-4 bg-stone-800 rounded-lg border-2 border-teal-500/50 flex-grow flex items-center justify-center">
                                <p className="text-teal-200 text-xl text-center font-semibold whitespace-pre-wrap font-sans">{affirmation}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const ExpandedStatesModule: React.FC = () => {
    const audioContextRef = useRef<AudioContext | null>(null);
    const gainNodeRef = useRef<GainNode | null>(null);
    const oscillatorsRef = useRef<{ left: OscillatorNode; right: OscillatorNode } | null>(null);
    const [activeSound, setActiveSound] = useState<{ label: string; freq: number } | null>(null);

    const playBinauralBeat = (label: string, baseFreq: number, beatFreq: number) => {
        if (audioContextRef.current && activeSound) {
            stopSound(false);
        }
        
        // Use a single, reused AudioContext if possible
        const context = audioContextRef.current || new ((window as any).AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = context;

        // Immediately resume if context is suspended (required by browser policies)
        if (context.state === 'suspended') {
            context.resume();
        }

        const gainNode = context.createGain();
        gainNode.gain.setValueAtTime(0, context.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.2, context.currentTime + 0.5); // Fade in
        gainNode.connect(context.destination);
        gainNodeRef.current = gainNode;

        const oscL = context.createOscillator();
        const oscR = context.createOscillator();
        oscL.type = 'sine';
        oscR.type = 'sine';
        oscL.frequency.setValueAtTime(baseFreq, context.currentTime);
        oscR.frequency.setValueAtTime(baseFreq + beatFreq, context.currentTime);
        
        const pannerL = context.createStereoPanner();
        pannerL.pan.setValueAtTime(-1, context.currentTime);
        const pannerR = context.createStereoPanner();
        pannerR.pan.setValueAtTime(1, context.currentTime);

        oscL.connect(pannerL).connect(gainNode);
        oscR.connect(pannerR).connect(gainNode);
        
        oscL.start();
        oscR.start();

        oscillatorsRef.current = { left: oscL, right: oscR };
        setActiveSound({ label, freq: beatFreq });
    };

    const stopSound = (fullCleanup = true) => {
        if (gainNodeRef.current && audioContextRef.current && oscillatorsRef.current) {
            gainNodeRef.current.gain.linearRampToValueAtTime(0, audioContextRef.current.currentTime + 0.5); // Fade out
            
            const cleanup = () => {
                oscillatorsRef.current?.left.stop();
                oscillatorsRef.current?.right.stop();
                oscillatorsRef.current = null;
                if (fullCleanup && audioContextRef.current) {
                    audioContextRef.current.close();
                    audioContextRef.current = null;
                }
                setActiveSound(null);
            };
            setTimeout(cleanup, 500);
        }
    };
    
    // Cleanup on component unmount
    useEffect(() => {
        return () => {
             if (audioContextRef.current) {
                stopSound(true);
            }
        };
    }, []);

    const frequencies = [
        { label: 'Focus 10: Mente despierta / Cuerpo dormido', freq: 8, base: 130 },
        { label: 'Focus 12: Conciencia Expandida', freq: 7, base: 120 },
        { label: 'Focus 15: Estado de no tiempo', freq: 5, base: 110 },
        { label: 'Focus 21: Puente interdimensional', freq: 3.5, base: 100 },
        { label: 'Resonancia Terrestre (Schumann)', freq: 7.83, base: 125 },
    ];

    return (
        <div className="p-4 md:p-8 text-stone-200">
            <h2 className="text-3xl font-bold text-teal-300 mb-6 text-center">Estados Expandidos de Conciencia</h2>
            <div className="max-w-4xl mx-auto space-y-8">
                
                {/* Hemi-Sync Player */}
                <div className="bg-stone-900/50 p-6 rounded-xl shadow-lg">
                    <h3 className="text-2xl font-bold text-teal-400 mb-4">Entrenamiento Hemi-Sync</h3>
                    <p className="text-stone-300 mb-4">Hemi-Sync (Sincronización Hemisférica) utiliza frecuencias de audio específicas para sincronizar los hemisferios cerebrales, facilitando el acceso a estados de conciencia más profundos. <strong className="text-teal-300">Usa auriculares</strong> para una experiencia óptima.</p>
                    <div className="flex flex-wrap gap-4 mb-4">
                        {frequencies.map(f => (
                            <button key={f.label} onClick={() => playBinauralBeat(f.label, f.base, f.freq)} className={`px-4 py-2 rounded-lg font-bold transition-all ${activeSound?.label === f.label ? 'bg-teal-500 text-white shadow-lg' : 'bg-stone-700 hover:bg-stone-600'}`}>
                                {f.label} ({f.freq} Hz)
                            </button>
                        ))}
                    </div>
                    {activeSound && (
                        <div className="flex items-center justify-between p-3 bg-stone-800 rounded-lg">
                            <p className="text-teal-300">Reproduciendo: {activeSound.label}</p>
                            <button onClick={() => stopSound(true)} className="px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-lg text-white font-bold">Detener</button>
                        </div>
                    )}
                </div>

                {/* Foundational Techniques */}
                <div className="bg-stone-900/50 p-6 rounded-xl shadow-lg">
                    <h3 className="text-2xl font-bold text-teal-400 mb-4">Técnicas Fundamentales</h3>
                    <div className="space-y-4 text-stone-300">
                        <div>
                            <h4 className="font-semibold text-lg">Caja de Conversión de Energía:</h4>
                            <p>Visualiza una 'caja' donde depositas todas tus preocupaciones y distracciones externas. Este es el primer paso para despejar tu mente y prepararte para la experiencia.</p>
                        </div>
                        <div>
                            <h4 className="font-semibold text-lg">Globo de Energía (Energy Balloon):</h4>
                            <p>Crea y dirige un flujo de energía protectora que te rodea. Comienza en tu cabeza, fluye hasta tus pies y vuelve a subir, formando una barrera protectora contra energías de baja vibración, especialmente útil al explorar estados fuera del cuerpo.</p>
                        </div>
                    </div>
                </div>

                 <div className="bg-stone-900/50 p-6 rounded-xl shadow-lg">
                    <h3 className="text-2xl font-bold text-teal-400 mb-4">Técnicas Avanzadas</h3>
                    <ul className="list-disc list-inside space-y-2 text-stone-300">
                        <li><span className="font-semibold">Técnicas Fuera del Cuerpo (OOBE):</span> Ejercicios preparatorios de relajación profunda y protección energética (como el Globo de Energía) para explorar conscientemente más allá de los límites del cuerpo físico.</li>
                        <li><span className="font-semibold">Viaje Temporal:</span> Utilizando un estado de Focus elevado (15 o 21), se emplean visualizaciones guiadas para acceder a información del pasado o explorar potenciales futuros, trascendiendo las limitaciones del tiempo lineal.</li>
                    </ul>
                </div>

                <AudioTranscriptionModule />
            </div>
        </div>
    );
}

const AudioTranscriptionModule: React.FC = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [transcription, setTranscription] = useState('');
    const [status, setStatus] = useState('Inactivo');
    const sessionPromiseRef = useRef<Promise<any> | null>(null);

    const startTranscription = async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert('La API de Media Devices no es compatible con este navegador.');
            return;
        }

        setIsRecording(true);
        setTranscription('');
        setStatus('Conectando con Gemini...');

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            // FIX: Cast window to any to support webkitAudioContext for older browsers and resolve TypeScript error.
            const inputAudioContext = new ((window as any).AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            
            let currentInputTranscription = '';

            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setStatus('Escuchando... Habla ahora.');
                        const source = inputAudioContext.createMediaStreamSource(stream);
                        const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const l = inputData.length;
                            const int16 = new Int16Array(l);
                            for (let i = 0; i < l; i++) {
                                int16[i] = inputData[i] * 32768;
                            }
                            const pcmBlob: GenaiBlob = {
                                data: encode(new Uint8Array(int16.buffer)),
                                mimeType: 'audio/pcm;rate=16000',
                            };

                            sessionPromiseRef.current?.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContext.destination);
                    },
                    onmessage: (message: LiveServerMessage) => {
                        if (message.serverContent?.inputTranscription) {
                            const text = message.serverContent.inputTranscription.text;
                            currentInputTranscription += text;
                            setTranscription(currentInputTranscription);
                        }
                        if (message.serverContent?.turnComplete) {
                            currentInputTranscription = '';
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Error de sesión:', e);
                        setStatus('Error en la conexión.');
                        stopTranscription();
                    },
                    onclose: (e: CloseEvent) => {
                        setStatus('Conexión cerrada.');
                        stopTranscription(false);
                    },
                },
                config: {
                    inputAudioTranscription: {},
                    // FIX: Per Gemini API guidelines, responseModalities must contain Modality.AUDIO for Live API.
                    responseModalities: [Modality.AUDIO] // No queremos respuesta de audio
                },
            });

        } catch (error) {
            console.error('Error al iniciar la transcripción:', error);
            setStatus('Error de permisos del micrófono.');
            setIsRecording(false);
        }
    };

    const stopTranscription = useCallback((closeSession = true) => {
        setIsRecording(false);
        setStatus('Transcripción finalizada.');
        if (sessionPromiseRef.current && closeSession) {
            sessionPromiseRef.current.then(session => session.close());
            sessionPromiseRef.current = null;
        }
    },[]);

    return (
        <div className="bg-stone-900/50 p-6 rounded-xl shadow-lg mt-8">
            <h3 className="text-2xl font-bold text-teal-400 mb-4">Diario de Voz con Transcripción</h3>
            <p className="text-stone-400 mb-4">Graba tus pensamientos, sueños o reflexiones y Gemini los transcribirá en tiempo real.</p>
            <div className="flex items-center space-x-4 mb-4">
                <button 
                    onClick={isRecording ? stopTranscription : startTranscription}
                    className={`p-4 rounded-full transition-all duration-300 ${isRecording ? 'bg-rose-600 hover:bg-rose-500 animate-pulse' : 'bg-teal-600 hover:bg-teal-500'}`}
                >
                    {isRecording ? <StopIcon className="w-8 h-8 text-white"/> : <MicIcon className="w-8 h-8 text-white"/>}
                </button>
                <div className="text-lg text-stone-300 font-medium">Estado: <span className="text-teal-400">{status}</span></div>
            </div>
            <div className="w-full min-h-[100px] bg-stone-800 border border-stone-700 rounded-lg p-3 text-stone-200">
                {transcription || <span className="text-stone-500">La transcripción aparecerá aquí...</span>}
            </div>
        </div>
    );
};


// ==== MAIN APP COMPONENT ====

export default function App() {
    const [activeTab, setActiveTab] = useState<Tab>(Tab.Entrenamiento);

    const renderContent = () => {
        switch (activeTab) {
            case Tab.Diagnostico: return <DiagnosisModule />;
            case Tab.Entrenamiento: return <VagusNerveActivation />;
            case Tab.Coherencia: return <CoherenceModule />;
            case Tab.Manifestacion: return <ManifestationModule />;
            case Tab.Conciencia: return <ExpandedStatesModule />;
            default: return <VagusNerveActivation />;
        }
    };

    const tabs = Object.values(Tab);

    return (
        <div className="bg-stone-950 min-h-screen font-sans text-white antialiased">
            <header className="bg-stone-900/80 backdrop-blur-sm p-4 sticky top-0 z-10 shadow-lg">
                <div className="container mx-auto flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-teal-300 flex items-center">
                        <SparkleIcon className="w-7 h-7 mr-2"/>
                        Coherencia, Conciencia y Calma
                    </h1>
                    <nav className="hidden md:flex space-x-1">
                        {tabs.map(tab => (
                            <button 
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 py-2 rounded-md font-medium transition-colors ${activeTab === tab ? 'bg-teal-600 text-white' : 'hover:bg-stone-700'}`}
                            >
                                {tab}
                            </button>
                        ))}
                    </nav>
                </div>
                 <div className="md:hidden mt-4">
                    <select
                        value={activeTab}
                        onChange={(e) => setActiveTab(e.target.value as Tab)}
                        className="w-full bg-stone-800 border border-stone-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-teal-500"
                    >
                        {tabs.map(tab => (
                            <option key={tab} value={tab}>{tab}</option>
                        ))}
                    </select>
                </div>
            </header>

            <main className="container mx-auto p-4">
                {renderContent()}
            </main>
        </div>
    );
}
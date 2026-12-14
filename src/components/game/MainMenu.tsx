'use client';

import { motion } from 'framer-motion';
import { getTranslation } from '@/lib/i18n';
import type { Gender } from '@/lib/game-data/types';
import Portrait from '@/desktop/Portrait';
import Link from 'next/link';
import { Play, RotateCcw, Monitor, Globe } from 'lucide-react';

interface MainMenuProps {
    gender: Gender;
    choose: (value: Gender) => void;
    onNewGame: () => void;
    onLoadGame: () => void;
    hasSave: boolean;
    language: 'en' | 'zh';
    setLanguage: (lang: 'en' | 'zh') => void;
}

export default function MainMenu({ gender, choose, onNewGame, onLoadGame, hasSave, language, setLanguage }: MainMenuProps) {
    const t = (key: string) => getTranslation(language, key);

    const toggleLanguage = () => {
        setLanguage(language === 'en' ? 'zh' : 'en');
    };

    return (
        <div className="relative flex min-h-dvh w-full flex-col items-center justify-center bg-[#282544] py-20">
            {/* Illustrated campus */}
            <div
                className="absolute inset-0 bg-[url('/assets/backgrounds/spring.png')] bg-cover bg-center opacity-80"
            />

            <div className="absolute top-8 right-8 z-20">
                <button
                    onClick={toggleLanguage}
                    className="flex items-center space-x-2 rounded-full bg-[#292439aa] px-4 py-2 text-white backdrop-blur-md hover:bg-[#292439dd]"
                >
                    <Globe className="h-4 w-4" />
                    <span>{language === 'en' ? 'English' : '中文'}</span>
                </button>
            </div>

            <div className="z-10 flex flex-col items-center space-y-6 rounded-[40px] bg-[#221f40a8] px-6 sm:px-9 py-8 shadow-2xl backdrop-blur-md">
                <motion.div
                    initial={{ opacity: 0, y: -50 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1 }}
                    className="text-center"
                >
                    <h1 className="text-6xl font-serif italic text-white drop-shadow-lg">
                        Love Sim
                    </h1>
                    <p className="mt-2 text-sm text-pink-100 tracking-widest">
                        {language === 'zh' ? '浮光恋曲 · 雾城大学' : 'Mist City University Chronicles'}
                    </p>
                </motion.div>

                <div className="flex gap-3" role="group" aria-label={language === 'zh' ? '选择主角' : 'Protagonist'}>
                    {(['male','female'] as const).map(id =>
                        <button key={id} aria-pressed={gender === id} onClick={() => choose(id)}
                            className="w-30 rounded-2xl bg-white/10 p-2 text-sm text-white transition hover:bg-white/20 aria-pressed:bg-white/25 aria-pressed:ring-2 aria-pressed:ring-pink-200">
                            <span className="mx-auto block h-25 overflow-hidden [&>span]:mx-auto [&>span]:h-40">
                                <Portrait gender={id} id="lin"/>
                            </span>
                            <b className="block py-1">{language === 'zh' ? (id === 'male' ? '林轩 · 男生' : '林夏 · 女生') :
                                (id === 'male' ? 'Lin Xuan · M' : 'Lin Xia · F')}</b>
                            <small className="text-pink-100">{language === 'zh' ? (id === "male" ? "邂逅女生" : "邂逅男生") :
                                (id === "male" ? "Meet women" : "Meet men")}</small>
                        </button>)}
                </div>
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.5, duration: 0.5 }}
                    className="flex flex-col space-y-4 w-64"
                >
                    <button
                        onClick={onNewGame}
                        className="group relative flex items-center justify-center space-x-3 rounded-full bg-white/10 px-8 py-4 text-lg font-semibold text-white backdrop-blur-md transition-all hover:bg-pink-500 hover:scale-105 hover:shadow-[0_0_20px_rgba(236,72,153,0.5)]"
                    >
                        <Play className="h-5 w-5 fill-current" />
                        <span>{t('newGame')}</span>
                    </button>

                    <button
                        onClick={onLoadGame}
                        disabled={!hasSave}
                        className={`group relative flex items-center justify-center space-x-3 rounded-full px-8 py-4 text-lg font-semibold backdrop-blur-md transition-all ${hasSave
                            ? "bg-white/10 text-white hover:bg-blue-500 hover:scale-105 hover:shadow-[0_0_20px_rgba(59,130,246,0.5)]"
                            : "bg-white/5 text-white/60 cursor-not-allowed"
                            }`}
                    >
                        <RotateCcw className="h-5 w-5" />
                        <span>{t('continue')}</span>
                    </button>

                    <Link href="/desktop"
                        className="flex items-center justify-center gap-3 rounded-full bg-white/10 px-8 py-4 text-lg font-semibold text-white backdrop-blur-md transition-all hover:bg-purple-500 hover:scale-105"
                    >
                        <Monitor className="h-5 w-5" />
                        {language === 'zh' ? '桌面版预览' : 'Desktop preview'}
                    </Link>
                </motion.div>
            </div>

            <div className="absolute bottom-4 text-xs text-white">
                v0.8.5 · Mist City
            </div>
        </div>
    );
}

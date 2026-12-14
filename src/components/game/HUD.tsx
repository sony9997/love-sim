'use client';

import { useGameStore } from '@/lib/store';
import { getTranslation } from '@/lib/i18n';
import { Clock, Wallet, Brain, Heart, Dumbbell, LucideIcon } from 'lucide-react';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export default function HUD() {
    const { time, player, language } = useGameStore();
    const t = (key: string) => getTranslation(language, key);

    const weekdays = language === 'zh' ? WEEKDAYS_ZH : WEEKDAYS;

    return (
        <div className="absolute top-0 left-0 right-0 z-40 flex items-start justify-between p-2 sm:p-6 pointer-events-none">
            {/* Time & Money Widget */}
            <div className="flex flex-col space-y-2 pointer-events-auto">
                <div className="flex items-center space-x-1 sm:space-x-4 rounded-full border border-white/10 bg-black/60 px-2 sm:px-6 py-3 backdrop-blur-md shadow-lg">
                    <div className="flex items-center space-x-2 text-blue-300">
                        <Clock className="h-5 w-5" />
                        <span className="text-xs sm:text-xl font-mono font-bold">
                            {weekdays[time.weekday]} {Math.floor(time.hour).toString().padStart(2, '0')}:{String(Math.round(time.hour % 1 * 60)).padStart(2, '0')}
                        </span>
                    </div>
                    <div className="h-6 w-px bg-white/20" />
                    <div className="flex items-center space-x-2 text-yellow-400">
                        <Wallet className="h-5 w-5" />
                        <span className="text-xs sm:text-lg font-bold">{t('money')}{player.stats.money}</span>
                    </div>
                </div>

                <div className="px-4 py-1 rounded-full bg-black/40 backdrop-blur-sm text-xs text-gray-400 text-center w-fit self-center">
                    {language === 'zh' ? `第 ${time.day} 天` : `Day ${time.day}`}
                </div>
            </div>

            {/* Stats Widget */}
            <div className="flex space-x-1 sm:space-x-3 pointer-events-auto">
                <StatBadge icon={Brain} value={player.stats.intelligence} color="text-blue-400" label={t('stats.intelligence')} />
                <StatBadge icon={Heart} value={player.stats.charm} color="text-pink-400" label={t('stats.charm')} />
                <StatBadge icon={Dumbbell} value={player.stats.fitness} color="text-orange-400" label={t('stats.fitness')} />
            </div>
        </div>
    );
}

function StatBadge({ icon: Icon, value, color, label }: { icon: LucideIcon, value: number, color: string, label: string }) {
    return (
        <div className="group flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/60 p-2 backdrop-blur-md transition-all hover:scale-110 hover:bg-white/10 w-10 sm:w-16 h-20">
            <Icon className={`h-5 w-5 ${color} mb-1`} />
            <span className="text-sm font-bold text-white">{value}</span>
            <span className="text-[10px] text-gray-400 uppercase">{label}</span>
        </div>
    );
}

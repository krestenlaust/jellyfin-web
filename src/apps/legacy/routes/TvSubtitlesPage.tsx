import React, { type CSSProperties, type FC, useEffect, useState } from 'react';

import subtitleAppearanceHelper from 'components/subtitlesettings/subtitleappearancehelper';
import type { ItemDto } from 'types/base/models/item-dto';

import './tvHome.scss';
import './tvDetails.scss';

interface TvSubtitlesPageProps {
    playItem?: ItemDto;
    audioStreamIndex?: number;
    subtitleStreamIndex: number;
    onAudioStreamChange: (index: number) => void;
    onSubtitleStreamChange: (index: number) => void;
    onSearchSubtitles?: () => void;
    canSearchSubtitles?: boolean;
    translate: (key: string) => string;
}

interface SubtitleAppearance {
    textSize?: string;
    textWeight?: string;
    dropShadow?: string;
    font?: string;
    textBackground?: string;
    textColor?: string;
    verticalPosition?: string | number;
    [key: string]: unknown;
}

function getPreviewStyle(settings: SubtitleAppearance): CSSProperties {
    const styles = subtitleAppearanceHelper.getStyles(settings, true).text as { name: string, value: string }[];
    return styles.reduce<Record<string, string>>((result, style) => {
        const key = style.name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
        result[key] = style.value;
        return result;
    }, {}) as CSSProperties;
}

const TvSubtitlesPage: FC<TvSubtitlesPageProps> = ({
    playItem,
    audioStreamIndex,
    subtitleStreamIndex,
    onAudioStreamChange,
    onSubtitleStreamChange,
    onSearchSubtitles,
    canSearchSubtitles = true,
    translate
}) => {
    const [ appearance, setAppearance ] = useState<SubtitleAppearance>({});
    const mediaSource = playItem?.MediaSources?.[0];
    const audioStreams = mediaSource?.MediaStreams?.filter(stream => stream.Type === 'Audio') ?? [];
    const subtitleStreams = mediaSource?.MediaStreams?.filter(stream => stream.Type === 'Subtitle') ?? [];

    useEffect(() => {
        let cancelled = false;
        import('scripts/settings/userSettings')
            .then(({ currentSettings }) => {
                if (!cancelled) {
                    setAppearance(currentSettings.getSubtitleAppearanceSettings() as SubtitleAppearance);
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, []);

    const updateAppearance = (key: keyof SubtitleAppearance, value: string) => {
        const next = { ...appearance, [key]: value };
        setAppearance(next);
        import('scripts/settings/userSettings')
            .then(({ currentSettings }) => {
                currentSettings.setSubtitleAppearanceSettings(next, undefined);
            })
            .catch(() => undefined);
    };

    return (
        <div className='tv-subtitles-page'>
            <h2 className='tv-page-heading'>{translate('Subtitles')}</h2>
            <div className='tv-subtitles-layout'>
                <section className='tv-subtitle-section'>
                    <h3>{translate('Subtitles')}</h3>
                    <div className='tv-subtitle-tracks' role='group' aria-label={translate('Subtitles')}>
                        <button
                            type='button'
                            className='tv-subtitle-track focusable'
                            aria-pressed={subtitleStreamIndex === -1}
                            onClick={() => onSubtitleStreamChange(-1)}
                        >
                            {translate('Off')}
                        </button>
                        {subtitleStreams.map(stream => (
                            <button
                                type='button'
                                key={stream.Index}
                                className='tv-subtitle-track focusable'
                                aria-pressed={subtitleStreamIndex === stream.Index}
                                onClick={() => onSubtitleStreamChange(stream.Index ?? -1)}
                            >
                                {stream.DisplayTitle ?? stream.Language ?? `${translate('Subtitles')} ${stream.Index}`}
                            </button>
                        ))}
                    </div>
                    {subtitleStreams.length === 0 && (
                        <p className='tv-subtitles-empty'>{translate('None')}</p>
                    )}
                    {onSearchSubtitles && canSearchSubtitles && (
                        <button
                            type='button'
                            className='tv-button tv-button-secondary focusable tv-subtitles-download'
                            onClick={onSearchSubtitles}
                        >
                            {translate('EditSubtitles')}
                        </button>
                    )}
                </section>

                {audioStreams.length > 1 && (
                    <section className='tv-subtitle-section'>
                        <h3>{translate('Audio')}</h3>
                        <label className='tv-track-field'>
                            <span>{translate('Audio')}</span>
                            <select
                                className='tv-track-select focusable'
                                value={audioStreamIndex ?? ''}
                                onChange={event => onAudioStreamChange(Number(event.target.value))}
                            >
                                {audioStreams.map(stream => (
                                    <option key={stream.Index} value={stream.Index}>
                                        {stream.DisplayTitle ?? stream.Language ?? `${translate('Audio')} ${stream.Index}`}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </section>
                )}

                <section className='tv-subtitle-section'>
                    <h3>{translate('HeaderSubtitleAppearance')}</h3>
                    <div className='tv-subtitle-preview'>
                        <span className='tv-subtitle-preview-text' style={getPreviewStyle(appearance)}>{translate('TheseSettingsAffectSubtitlesOnThisDevice')}</span>
                    </div>
                    <div className='tv-subtitle-appearance'>
                        <label className='tv-track-field'>
                            <span>{translate('LabelTextSize')}</span>
                            <select
                                className='tv-track-select focusable'
                                value={appearance.textSize ?? ''}
                                onChange={event => updateAppearance('textSize', event.target.value)}
                            >
                                <option value='smaller'>{translate('Smaller')}</option>
                                <option value='small'>{translate('Small')}</option>
                                <option value=''>{translate('Normal')}</option>
                                <option value='large'>{translate('Large')}</option>
                                <option value='larger'>{translate('Larger')}</option>
                                <option value='extralarge'>{translate('ExtraLarge')}</option>
                            </select>
                        </label>
                        <label className='tv-track-field'>
                            <span>{translate('LabelTextWeight')}</span>
                            <select
                                className='tv-track-select focusable'
                                value={appearance.textWeight ?? 'normal'}
                                onChange={event => updateAppearance('textWeight', event.target.value)}
                            >
                                <option value='normal'>{translate('Normal')}</option>
                                <option value='bold'>{translate('Bold')}</option>
                            </select>
                        </label>
                        <label className='tv-track-field'>
                            <span>{translate('LabelDropShadow')}</span>
                            <select
                                className='tv-track-select focusable'
                                value={appearance.dropShadow ?? ''}
                                onChange={event => updateAppearance('dropShadow', event.target.value)}
                            >
                                <option value='none'>{translate('None')}</option>
                                <option value='raised'>{translate('Raised')}</option>
                                <option value='depressed'>{translate('Depressed')}</option>
                                <option value='uniform'>{translate('Uniform')}</option>
                                <option value=''>{translate('DropShadow')}</option>
                            </select>
                        </label>
                        <label className='tv-track-field'>
                            <span>{translate('LabelFont')}</span>
                            <select
                                className='tv-track-select focusable'
                                value={appearance.font ?? ''}
                                onChange={event => updateAppearance('font', event.target.value)}
                            >
                                <option value=''>{translate('Default')}</option>
                                <option value='typewriter'>{translate('Typewriter')}</option>
                                <option value='print'>{translate('Print')}</option>
                                <option value='console'>{translate('Console')}</option>
                                <option value='cursive'>{translate('Cursive')}</option>
                                <option value='casual'>{translate('Casual')}</option>
                                <option value='smallcaps'>{translate('SmallCaps')}</option>
                            </select>
                        </label>
                    </div>
                </section>
            </div>
        </div>
    );
};

export default TvSubtitlesPage;

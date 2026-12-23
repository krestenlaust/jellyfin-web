import React, { type FC } from 'react';

import type { ItemDto } from 'types/base/models/item-dto';

import './tvHome.scss';
import './tvDetails.scss';

interface MetadataEntry {
    Id?: string;
    Name?: string | null;
}

interface MetadataSection {
    key: string;
    titleKey: string;
    type: 'Genre' | 'Studio' | 'Person';
    entries: MetadataEntry[];
}

interface TvDetailsInfoPageProps {
    item?: ItemDto;
    onSelectMetadata?: (item: ItemDto) => void;
    translate: (key: string) => string;
}

const TvDetailsInfoPage: FC<TvDetailsInfoPageProps> = ({ item, onSelectMetadata, translate }) => {
    if (!item) return null;

    const genres: MetadataEntry[] = item.GenreItems
        ?? item.Genres?.map(name => ({ Name: name }))
        ?? [];
    const studios: MetadataEntry[] = item.Studios ?? [];
    const directors: MetadataEntry[] = (item.People ?? [])
        .filter(person => person.Type === 'Director')
        .map(person => ({ Id: person.Id, Name: person.Name }));
    const writers: MetadataEntry[] = (item.People ?? [])
        .filter(person => person.Type === 'Writer')
        .map(person => ({ Id: person.Id, Name: person.Name }));

    const sections: MetadataSection[] = [
        { key: 'genres', titleKey: 'Genres', type: 'Genre', entries: genres },
        { key: 'studios', titleKey: 'Studios', type: 'Studio', entries: studios },
        { key: 'directors', titleKey: 'Director', type: 'Person', entries: directors },
        { key: 'writers', titleKey: 'Writers', type: 'Person', entries: writers }
    ].filter(section => section.entries.some(entry => entry.Name)) as MetadataSection[];
    const overview = item.Overview?.trim();

    if (sections.length === 0 && !overview) {
        return (
            <div className='tv-details-info-page'>
                <h2 className='tv-page-heading'>{translate('Details')}</h2>
                <p className='tv-details-info-empty'>{translate('MessageNothingHere')}</p>
            </div>
        );
    }

    return (
        <div className='tv-details-info-page'>
            <h2 className='tv-page-heading'>{translate('Details')}</h2>
            {overview && (
                <section className='tv-details-info-section'>
                    <h3>{translate('Overview')}</h3>
                    <p className='tv-details-info-overview'>{overview}</p>
                </section>
            )}
            {sections.map(section => (
                <section key={section.key} className='tv-details-info-section'>
                    <h3>{translate(section.titleKey)}</h3>
                    <div className='tv-details-info-links'>
                        {section.entries.filter(entry => entry.Name).map(entry => {
                            const label = entry.Name ?? '';
                            if (!entry.Id || !onSelectMetadata) {
                                return (
                                    <span key={`${label}-${entry.Id ?? ''}`} className='tv-details-info-label'>{label}</span>
                                );
                            }
                            return (
                                <button
                                    type='button'
                                    key={entry.Id}
                                    className='tv-details-info-link focusable'
                                    aria-label={label}
                                    onClick={() => onSelectMetadata({
                                        Id: entry.Id,
                                        Name: entry.Name,
                                        Type: section.type,
                                        ServerId: item.ServerId
                                    } as ItemDto)}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </section>
            ))}
        </div>
    );
};

export default TvDetailsInfoPage;

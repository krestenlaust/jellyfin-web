import React, { type FC } from 'react';

import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person';

import './tvHome.scss';
import './tvDetails.scss';

interface TvCreditsPageProps {
    people: BaseItemPerson[];
    getPersonImageUrl?: (person: BaseItemPerson) => string | undefined;
    onSelectPerson?: (person: BaseItemPerson) => void;
    translate: (key: string) => string;
}

const TvCreditsPage: FC<TvCreditsPageProps> = ({
    people,
    getPersonImageUrl,
    onSelectPerson,
    translate
}) => {
    const cast = people.filter(person => person.Type === 'Actor' || person.Type === 'GuestStar');
    const crew = people.filter(person => person.Type !== 'Actor' && person.Type !== 'GuestStar');

    return (
        <div className='tv-credits-page'>
            <h2 className='tv-page-heading'>{translate('HeaderCastAndCrew')}</h2>

            {cast.length > 0 && (
                <section className='tv-credits-section'>
                    <h3>{translate('Cast')}</h3>
                    <div className='tv-credits-cast'>
                        {cast.map(person => {
                            const imageUrl = getPersonImageUrl?.(person);
                            return (
                                <button
                                    type='button'
                                    key={`${person.Id}-${person.Role ?? ''}`}
                                    className='tv-credit-person focusable'
                                    aria-label={person.Name ?? undefined}
                                    onClick={() => onSelectPerson?.(person)}
                                >
                                    <span className='tv-credit-person-image'>
                                        {imageUrl && <img src={imageUrl} alt='' loading='lazy' decoding='async' />}
                                        {!imageUrl && <span className='tv-credit-person-fallback'>{(person.Name ?? '?').slice(0, 1)}</span>}
                                    </span>
                                    <span className='tv-credit-person-name'>{person.Name}</span>
                                    {person.Role && <span className='tv-credit-person-role'>{person.Role}</span>}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            {crew.length > 0 && (
                <section className='tv-credits-section'>
                    <h3>{translate('Crew')}</h3>
                    <div className='tv-credits-crew'>
                        {crew.map(person => (
                            <button
                                type='button'
                                key={`${person.Id}-${person.Type ?? ''}-${person.Role ?? ''}`}
                                className='tv-credit-crew-row focusable'
                                onClick={() => onSelectPerson?.(person)}
                                aria-label={person.Name ?? undefined}
                            >
                                <span className='tv-credit-crew-name'>{person.Name}</span>
                                <span className='tv-credit-crew-role'>{person.Type}</span>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {people.length === 0 && (
                <p className='tv-credits-empty'>{translate('None')}</p>
            )}
        </div>
    );
};

export default TvCreditsPage;

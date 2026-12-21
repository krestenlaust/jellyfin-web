import React, { type FC } from 'react';

import './tvHome.scss';
import './tvSkeleton.scss';

interface TvSkeletonBlockProps {
    className?: string;
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

export const TvSkeletonBlock: FC<TvSkeletonBlockProps> = ({ className }) => {
    const classes = [ 'tv-skeleton', className ].filter(Boolean).join(' ');
    return <div className={classes} aria-hidden='true' />;
};

export const TvSkeletonHero: FC = () => (
    <div className='tv-skeleton-hero' aria-hidden='true'>
        <TvSkeletonBlock className='tv-skeleton-hero-title' />
        <TvSkeletonBlock className='tv-skeleton-line-short' />
        <TvSkeletonBlock className='tv-skeleton-line' />
        <TvSkeletonBlock className='tv-skeleton-line-short' />
        <div className='tv-skeleton-buttons'>
            <TvSkeletonBlock className='tv-skeleton-button' />
            <TvSkeletonBlock className='tv-skeleton-button' />
        </div>
    </div>
);

export const TvSkeletonRow: FC<{ count?: number }> = ({ count = 5 }) => (
    <section className='tv-row tv-row-skeleton' aria-hidden='true'>
        <h2>
            <TvSkeletonBlock className='tv-skeleton-row-title' />
        </h2>
        <div className='tv-skeleton-cards'>
            {range(count).map(index => (
                <TvSkeletonBlock key={index} className='tv-skeleton-card' />
            ))}
        </div>
    </section>
);

export const TvSkeletonPosterGrid: FC<{ count?: number }> = ({ count = 18 }) => (
    <div className='tv-skeleton-poster-grid' aria-hidden='true'>
        {range(count).map(index => (
            <TvSkeletonBlock key={index} className='tv-skeleton-poster' />
        ))}
    </div>
);

export const TvSkeletonList: FC<{ count?: number }> = ({ count = 4 }) => (
    <div className='tv-skeleton-list' aria-hidden='true'>
        {range(count).map(index => (
            <div key={index} className='tv-skeleton-list-item'>
                <TvSkeletonBlock className='tv-skeleton-list-image' />
                <div className='tv-skeleton-list-lines'>
                    <TvSkeletonBlock className='tv-skeleton-line-short' />
                    <TvSkeletonBlock className='tv-skeleton-line' />
                    <TvSkeletonBlock className='tv-skeleton-line-short' />
                </div>
            </div>
        ))}
    </div>
);

export const TvSkeletonSidebar: FC<{ compact?: boolean }> = ({ compact = false }) => (
    <aside className={`tv-details-sidebar${compact ? ' tv-season-sidebar' : ''}`} aria-hidden='true'>
        <div className='tv-details-sidebar-content'>
            <TvSkeletonBlock className='tv-skeleton-sidebar-title' />
            <TvSkeletonBlock className='tv-skeleton-line-short' />
            {!compact && (
                <>
                    <TvSkeletonBlock className='tv-skeleton-sidebar-overview' />
                    <TvSkeletonBlock className='tv-skeleton-line' />
                    <TvSkeletonBlock className='tv-skeleton-line-short' />
                </>
            )}
            <div className='tv-skeleton-sidebar-nav'>
                <TvSkeletonBlock className='tv-skeleton-button tv-skeleton-sidebar-button' />
                <TvSkeletonBlock className='tv-skeleton-button tv-skeleton-sidebar-button' />
                <TvSkeletonBlock className='tv-skeleton-button tv-skeleton-sidebar-button' />
            </div>
        </div>
    </aside>
);

export const TvSkeletonHome: FC = () => (
    <div className='tv-home tv-home-scroll tv-skeleton-page' aria-hidden='true'>
        <div className='tv-hero tv-hero-skeleton'>
            <TvSkeletonHero />
        </div>
        <div className='tv-rows-viewport'>
            <div className='tv-rows'>
                {range(3).map(index => (
                    <TvSkeletonRow key={index} />
                ))}
            </div>
        </div>
    </div>
);

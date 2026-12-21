import layoutManager from 'components/layoutManager';

import { AsyncRoute } from '../../../../components/router/AsyncRoute';

export const ASYNC_USER_ROUTES: AsyncRoute[] = [
    ...(layoutManager.tv ?
        [
            { path: 'home', page: 'TvHome' },
            { path: 'tvdetails', page: 'TvDetails' },
            { path: 'tvseason', page: 'TvSeason' },
            { path: 'search', page: 'TvSearch' }
        ] :
        [{ path: 'search', page: 'search' }]),
    { path: 'mypreferencesmenu', page: 'user/settings' },
    { path: 'quickconnect', page: 'quickConnect' },
    { path: 'userprofile', page: 'user/userprofile' }
];

export const DESKTOP_ENDPOINTS = {
	ALBUMS: (userId: number) => `/users/${userId}/albums`,
	POSTS: (userId: number) => `/users/${userId}/posts`
};

export const MOBILE_ENDPOINTS = {
	SUMMARY: '/user/:userId/summary',
	METRICS: '/metrics'
};
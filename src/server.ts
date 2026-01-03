import { app } from './app';
import { env } from './config/env';

const shutdown = async (signal: string) => {
	app.log.info({ signal }, 'Shutting down');
	await app.close();
	process.exit(0);
};

['SIGINT', 'SIGTERM', 'SIGQUIT'].forEach(signal =>
	process.on(signal, () => shutdown(signal))
);

const start = async () => {
	try {
		await app.listen({ port: env.PORT, host: '0.0.0.0' });
		app.log.info({ port: env.PORT }, 'BFF started');
	} catch (error) {
		app.log.error(error);
		process.exit(1);
	}
};

start();

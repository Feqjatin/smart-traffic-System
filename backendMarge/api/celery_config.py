from celery import Celery

BROKER_URL = 'redis://cache:6379/0'
RESULT_BACKEND_URL = 'redis://cache:6379/0'

app = Celery(
    'tasks',
    broker=BROKER_URL,
    backend=RESULT_BACKEND_URL,
    # Tell celery where the tasks are located within our new package structure
    include=['api.tasks']
)

if __name__ == '__main__':
    app.start()
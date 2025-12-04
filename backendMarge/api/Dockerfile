FROM python:3.9-slim

WORKDIR /app

# We copy the requirements file from the api folder
COPY ./api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy our application code into a subfolder to make it a package
COPY ./api /app/api

EXPOSE 8000
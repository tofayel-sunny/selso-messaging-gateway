# Use an official Node.js image as the base. This provides the environment
# to run your JavaScript code. We use the 'slim' version for a smaller image size.
FROM node:18-slim

# Set the working directory inside the container. All subsequent commands
# will be run from this directory.
WORKDIR /usr/src/app

# Copy the package.json and package-lock.json files into the container.
# This is done first to leverage Docker's build cache. If these files don't change,
# the 'npm install' step won't have to be rerun, making subsequent builds faster.
COPY package*.json ./

# Install the Node.js dependencies. The '--production' flag ensures only
# dependencies needed to run the app are installed, keeping the image small.
RUN npm install --production

# Copy the rest of your application code into the container.
COPY . .

# Expose the port that the application will listen on. This is a crucial
# step that tells Cloud Run which port to use for traffic.
EXPOSE 8004

# Define the command to run the application when the container starts.
CMD ["node", "index.js"]

// A Loom agent shell puts loom-bin/git first on PATH, which adds Loom-Thread and Pi-Session trailers
// to every commit while LOOM_THREAD_ID is set. Code under test that commits would sign as the agent
// running the suite; CI has neither variable. Tests of the shim set them themselves.
for (const name of ["LOOM_THREAD_ID", "PI_SESSION_ID"]) delete process.env[name];

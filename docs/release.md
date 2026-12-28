# Salanman 1.0.0 · Run the compiled application

Download the **Salanman-1.0.0.zip** release asset and extract it into a new directory. The archive includes the React build, ASP.NET Core application and PostgreSQL migrations. The separate **Source code** downloads are for development.

## Requirements

- ASP.NET Core Runtime 10, including the Microsoft.AspNetCore.App shared framework
- PostgreSQL, either the Windows server binaries or a dedicated database
- PowerShell 7 for the optional Windows helper

Check the runtime with `dotnet --list-runtimes`. No Node.js installation or .NET SDK is needed for the compiled package.

## Start on Windows

Run these commands in the extracted directory. Adjust the first path for your installation.

```powershell
./scripts/postgres.ps1 -PgBin 'C:\Program Files\PostgreSQL\17\bin'
dotnet Salanman.dll --urls http://127.0.0.1:5188
```

The helper uses a local PostgreSQL cluster on port 55483 under the current Windows profile. It reuses that cluster on subsequent runs. Use the same PostgreSQL major version that created it. The helper is intended for local evaluation.

## Use a dedicated PostgreSQL database

Set the environment variable `ConnectionStrings__Mill` in your shell or secret manager to the connection string of a dedicated database. Run the following command from the directory containing Salanman.dll.

```sh
dotnet Salanman.dll --urls http://127.0.0.1:5188
```

The server applies migrations at startup. On a new installation open [Salanman](http://127.0.0.1:5188) locally and set up the first director. The workspace has no default accounts or business records. Keep it on loopback until you have reviewed employee permissions, network security, backups and recovery.

[First transaction and employee permissions](https://github.com/kurapikac2/Salanman/blob/v1.0.0/docs/guide.md)

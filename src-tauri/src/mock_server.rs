use serde::{Deserialize, Serialize};
use std::io::Cursor;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use tiny_http::{Header, Response, Server, StatusCode};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MockRouteDto {
    pub method: String,
    pub path: String,
    pub status: u16,
    pub headers: Vec<MockHeaderDto>,
    pub body: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MockHeaderDto {
    pub key: String,
    pub value: String,
    pub enabled: bool,
}

struct ServerRuntime {
    stop: Arc<AtomicBool>,
    server: Arc<Server>,
    join: Option<JoinHandle<()>>,
    routes: Arc<Mutex<Vec<MockRouteDto>>>,
}

static RUNTIME: Mutex<Option<ServerRuntime>> = Mutex::new(None);

fn normalize_path(path: &str) -> String {
    let without_query = path.split('?').next().unwrap_or(path);
    let trimmed = without_query.trim();
    if trimmed.is_empty() {
        return "/".to_string();
    }
    if trimmed.starts_with('/') {
        trimmed.to_string()
    } else {
        format!("/{trimmed}")
    }
}

fn path_matches(pattern: &str, request_path: &str) -> bool {
    let pattern = normalize_path(pattern);
    let request_path = normalize_path(request_path);
    let pattern_parts: Vec<&str> = pattern.split('/').filter(|part| !part.is_empty()).collect();
    let path_parts: Vec<&str> = request_path
        .split('/')
        .filter(|part| !part.is_empty())
        .collect();
    if pattern_parts.len() != path_parts.len() {
        return false;
    }
    pattern_parts
        .iter()
        .zip(path_parts.iter())
        .all(|(pattern_part, path_part)| pattern_part.starts_with(':') || pattern_part == path_part)
}

fn find_route(routes: &[MockRouteDto], method: &str, path: &str) -> Option<MockRouteDto> {
    routes
        .iter()
        .find(|route| {
            route.enabled
                && route.method.eq_ignore_ascii_case(method)
                && path_matches(&route.path, path)
        })
        .cloned()
}

fn cors_headers() -> Vec<Header> {
    vec![
        Header::from_bytes("Access-Control-Allow-Origin", "*").unwrap(),
        Header::from_bytes(
            "Access-Control-Allow-Methods",
            "GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS",
        )
        .unwrap(),
        Header::from_bytes("Access-Control-Allow-Headers", "*").unwrap(),
    ]
}

fn with_headers(
    mut response: Response<Cursor<Vec<u8>>>,
    headers: Vec<Header>,
) -> Response<Cursor<Vec<u8>>> {
    for header in headers {
        response = response.with_header(header);
    }
    response
}

fn stop_runtime_locked(runtime: &mut Option<ServerRuntime>) {
    if let Some(current) = runtime.take() {
        current.stop.store(true, Ordering::SeqCst);
        current.server.unblock();
        if let Some(join) = current.join {
            let _ = join.join();
        }
    }
}

#[tauri::command]
pub fn start_mock_server(port: u16, routes: Vec<MockRouteDto>) -> Result<String, String> {
    if port == 0 {
        return Err("Porta inválida".into());
    }

    let mut runtime = RUNTIME
        .lock()
        .map_err(|_| "Falha ao travar o servidor mock".to_string())?;
    stop_runtime_locked(&mut runtime);

    let stop = Arc::new(AtomicBool::new(false));
    let shared_routes = Arc::new(Mutex::new(routes));
    let addr = format!("127.0.0.1:{port}");
    let server = Arc::new(
        Server::http(&addr)
            .map_err(|error| format!("Não foi possível iniciar em {addr}: {error}"))?,
    );

    let thread_stop = Arc::clone(&stop);
    let thread_routes = Arc::clone(&shared_routes);
    let thread_server = Arc::clone(&server);

    let join = thread::spawn(move || {
        for request in thread_server.incoming_requests() {
            if thread_stop.load(Ordering::SeqCst) {
                break;
            }

            let method = request.method().as_str().to_string();
            let url = request.url().to_string();
            let mut headers = cors_headers();

            if method.eq_ignore_ascii_case("OPTIONS") {
                let response = with_headers(
                    Response::from_data(Vec::new()).with_status_code(204),
                    headers,
                );
                let _ = request.respond(response);
                continue;
            }

            let matched = thread_routes
                .lock()
                .ok()
                .and_then(|routes| find_route(&routes, &method, &url));

            let response = match matched {
                Some(route) => {
                    for header in route
                        .headers
                        .iter()
                        .filter(|item| item.enabled && !item.key.trim().is_empty())
                    {
                        if let Ok(parsed) =
                            Header::from_bytes(header.key.as_bytes(), header.value.as_bytes())
                        {
                            headers.push(parsed);
                        }
                    }
                    let body = route.body.into_bytes();
                    with_headers(
                        Response::from_data(body).with_status_code(StatusCode(route.status)),
                        headers,
                    )
                }
                None => {
                    let body = format!(
                        "{{\"error\":\"No mock route for {} {}\"}}",
                        method,
                        normalize_path(&url)
                    )
                    .into_bytes();
                    if let Ok(content_type) = Header::from_bytes("Content-Type", "application/json")
                    {
                        headers.push(content_type);
                    }
                    with_headers(Response::from_data(body).with_status_code(404), headers)
                }
            };

            let _ = request.respond(response);
        }
    });

    *runtime = Some(ServerRuntime {
        stop,
        server,
        join: Some(join),
        routes: shared_routes,
    });

    Ok(format!("http://127.0.0.1:{port}"))
}

#[tauri::command]
pub fn stop_mock_server() -> Result<(), String> {
    let mut runtime = RUNTIME
        .lock()
        .map_err(|_| "Falha ao travar o servidor mock".to_string())?;
    stop_runtime_locked(&mut runtime);
    Ok(())
}

#[tauri::command]
pub fn sync_mock_routes(routes: Vec<MockRouteDto>) -> Result<(), String> {
    let runtime = RUNTIME
        .lock()
        .map_err(|_| "Falha ao travar o servidor mock".to_string())?;
    let Some(current) = runtime.as_ref() else {
        return Ok(());
    };
    let mut locked = current
        .routes
        .lock()
        .map_err(|_| "Falha ao atualizar rotas do mock".to_string())?;
    *locked = routes;
    Ok(())
}

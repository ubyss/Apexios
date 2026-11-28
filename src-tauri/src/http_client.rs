use regex::Regex;
use reqwest::{
    header::{HeaderMap, HeaderName, HeaderValue, CONTENT_TYPE},
    multipart,
    redirect::Policy,
    Client, Method, Url,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    sync::OnceLock,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

#[derive(Deserialize)]
pub struct KeyValueRow {
    key: String,
    value: String,
    enabled: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RequestAuth {
    #[serde(rename = "type")]
    kind: String,
    token: Option<String>,
    username: Option<String>,
    password: Option<String>,
    key: Option<String>,
    value: Option<String>,
    add_to: Option<String>,
}

#[derive(Deserialize)]
pub struct RequestBody {
    #[serde(rename = "type")]
    kind: String,
    content: String,
    rows: Vec<KeyValueRow>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiRequest {
    id: String,
    method: String,
    url: String,
    params: Vec<KeyValueRow>,
    headers: Vec<KeyValueRow>,
    auth: RequestAuth,
    body: RequestBody,
    follow_redirects: bool,
    timeout: u64,
}

#[derive(Serialize)]
pub struct ResponseHeader {
    id: String,
    key: String,
    value: String,
    enabled: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiResponse {
    request_id: String,
    status: u16,
    status_text: String,
    time: u128,
    size: usize,
    headers: Vec<ResponseHeader>,
    body: String,
    content_type: String,
    received_at: u128,
}

fn resolve(value: &str, variables: &HashMap<String, String>) -> Result<String, String> {
    static PATTERN: OnceLock<Regex> = OnceLock::new();
    let pattern = PATTERN
        .get_or_init(|| Regex::new(r"\{\{\s*([\w.-]+)\s*\}\}").expect("valid variable pattern"));
    for captures in pattern.captures_iter(value) {
        if !variables.contains_key(&captures[1]) {
            return Err(format!("Variável não definida: {{{{{}}}}}", &captures[1]));
        }
    }
    Ok(pattern
        .replace_all(value, |captures: &regex::Captures<'_>| {
            variables[&captures[1]].clone()
        })
        .into_owned())
}

fn resolved_rows(
    rows: &[KeyValueRow],
    variables: &HashMap<String, String>,
) -> Result<Vec<(String, String)>, String> {
    rows.iter()
        .filter(|row| row.enabled && !row.key.trim().is_empty())
        .map(|row| {
            Ok((
                resolve(&row.key, variables)?,
                resolve(&row.value, variables)?,
            ))
        })
        .collect()
}

fn set_header(headers: &mut HeaderMap, key: &str, value: &str) -> Result<(), String> {
    let name = HeaderName::from_bytes(key.as_bytes())
        .map_err(|_| format!("Nome de cabeçalho inválido: {key}"))?;
    let value =
        HeaderValue::from_str(value).map_err(|_| format!("Valor inválido no cabeçalho {key}"))?;
    headers.insert(name, value);
    Ok(())
}

fn request_error(error: reqwest::Error, timeout: u64) -> String {
    if error.is_timeout() {
        format!("A requisição excedeu o limite de {timeout} ms")
    } else if error.is_connect() {
        "Não foi possível conectar ao servidor. Verifique a URL, a rede e o certificado TLS.".into()
    } else {
        format!("Falha na requisição: {}", error.without_url())
    }
}

#[tauri::command]
pub async fn execute_http_request(
    request: ApiRequest,
    variables: HashMap<String, String>,
) -> Result<ApiResponse, String> {
    let mut url = Url::parse(&resolve(request.url.trim(), &variables)?)
        .map_err(|_| "Informe uma URL válida iniciando com http:// ou https://".to_string())?;
    if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
        return Err("Informe uma URL válida iniciando com http:// ou https://".into());
    }
    let method = match request.method.as_str() {
        "GET" => Method::GET,
        "POST" => Method::POST,
        "PUT" => Method::PUT,
        "PATCH" => Method::PATCH,
        "DELETE" => Method::DELETE,
        "HEAD" => Method::HEAD,
        "OPTIONS" => Method::OPTIONS,
        _ => return Err("Método HTTP inválido".into()),
    };
    // Match URLSearchParams.set: replace each named parameter, preserving other URL parameters.
    for (key, value) in resolved_rows(&request.params, &variables)? {
        let mut pairs: Vec<(String, String)> = url
            .query_pairs()
            .into_owned()
            .filter(|(name, _)| name != &key)
            .collect();
        pairs.push((key, value));
        url.query_pairs_mut().clear().extend_pairs(pairs);
    }
    let mut headers = HeaderMap::new();
    for (key, value) in resolved_rows(&request.headers, &variables)? {
        set_header(&mut headers, &key, &value)?;
    }
    let auth = &request.auth;
    if auth.kind == "api-key" {
        if let Some(key) = auth.key.as_deref().filter(|key| !key.is_empty()) {
            let key = resolve(key, &variables)?;
            let value = resolve(auth.value.as_deref().unwrap_or_default(), &variables)?;
            if auth.add_to.as_deref() == Some("query") {
                let pairs: Vec<(String, String)> = url
                    .query_pairs()
                    .into_owned()
                    .filter(|(name, _)| name != &key)
                    .collect();
                url.query_pairs_mut()
                    .clear()
                    .extend_pairs(pairs)
                    .append_pair(&key, &value);
            } else {
                set_header(&mut headers, &key, &value)?;
            }
        }
    }
    if auth.kind == "oauth2" {
        return Err("OAuth 2.0 ainda não está disponível. Use um Bearer Token.".into());
    }
    if request.body.kind == "form-data" && method != Method::GET && method != Method::HEAD {
        // Reqwest must supply the multipart boundary, even when a collection imported a generic header.
        headers.remove(CONTENT_TYPE);
    }
    let timeout = if request.timeout == 0 {
        30_000
    } else {
        request.timeout
    };
    let client = Client::builder()
        .timeout(Duration::from_millis(timeout))
        .redirect(if request.follow_redirects {
            Policy::limited(10)
        } else {
            Policy::none()
        })
        .build()
        .map_err(|error| request_error(error, timeout))?;
    let mut builder = client.request(method.clone(), url);
    if auth.kind == "bearer" {
        if let Some(token) = auth.token.as_deref().filter(|token| !token.is_empty()) {
            set_header(
                &mut headers,
                "authorization",
                &format!("Bearer {}", resolve(token, &variables)?),
            )?;
        }
    }
    builder = builder.headers(headers.clone());
    if auth.kind == "basic" {
        builder = builder.basic_auth(
            resolve(auth.username.as_deref().unwrap_or_default(), &variables)?,
            Some(resolve(
                auth.password.as_deref().unwrap_or_default(),
                &variables,
            )?),
        );
    }
    if method != Method::GET && method != Method::HEAD {
        let body = &request.body;
        builder = match body.kind.as_str() {
            "none" => builder,
            "form-data" => {
                let mut form = multipart::Form::new();
                for (key, value) in resolved_rows(&body.rows, &variables)? {
                    form = form.text(key, value);
                }
                builder.multipart(form)
            }
            "urlencoded" => builder.form(&resolved_rows(&body.rows, &variables)?),
            "json" | "graphql" | "text" | "binary" => {
                if !headers.contains_key(CONTENT_TYPE) {
                    builder = builder.header(
                        CONTENT_TYPE,
                        match body.kind.as_str() {
                            "json" => "application/json",
                            "graphql" => "application/graphql",
                            "binary" => "application/octet-stream",
                            _ => "text/plain; charset=utf-8",
                        },
                    );
                }
                builder.body(resolve(&body.content, &variables)?)
            }
            _ => return Err("Tipo de body inválido".into()),
        };
    }
    let started = Instant::now();
    let response = builder
        .send()
        .await
        .map_err(|error| request_error(error, timeout))?;
    let status = response.status();
    let content_type = response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("text/plain")
        .to_string();
    let response_headers = response
        .headers()
        .iter()
        .enumerate()
        .map(|(index, (key, value))| ResponseHeader {
            id: format!("{}-header-{index}", request.id),
            key: key.to_string(),
            value: String::from_utf8_lossy(value.as_bytes()).into_owned(),
            enabled: true,
        })
        .collect();
    let bytes = response
        .bytes()
        .await
        .map_err(|error| request_error(error, timeout))?;
    let charset = content_type.split(';').skip(1).find_map(|part| {
        let (name, value) = part.trim().split_once('=')?;
        name.trim()
            .eq_ignore_ascii_case("charset")
            .then(|| value.trim().trim_matches('"'))
    });
    let encoding = charset
        .and_then(|label| encoding_rs::Encoding::for_label(label.as_bytes()))
        .unwrap_or(encoding_rs::UTF_8);
    let (body, _, _) = encoding.decode(&bytes);
    Ok(ApiResponse {
        request_id: request.id,
        status: status.as_u16(),
        status_text: status.canonical_reason().unwrap_or_default().to_string(),
        time: started.elapsed().as_millis().max(1),
        size: bytes.len(),
        headers: response_headers,
        body: body.into_owned(),
        content_type,
        received_at: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis(),
    })
}

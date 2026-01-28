import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { Button, message, Spin, Input } from 'antd';

import './index.less';
import { authService } from '../../services/auth';
import { userService } from '../../services/user';

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const organizationFromUrl = searchParams.get('organization'); // 从 URL 参数获取组织名称
  const [organization, setOrganization] = useState(''); // 组织名称输入框的值
  const isProcessingRef = useRef(false); // 防止重复执行
  const processedCodeRef = useRef(null); // 记录已处理的 code，避免重复处理
  
  // 初始化组织名称：优先使用 URL 参数，其次使用 sessionStorage（从应用大平台传递），最后使用 localStorage，最后使用之前登录用户的组织信息
  useEffect(() => {
    // 尝试从 sessionStorage 获取企业标识（从应用大平台传递）
    const appOrganization = sessionStorage.getItem('app_organization');
    
    if (organizationFromUrl) {
      setOrganization(organizationFromUrl);
      // 保存到 localStorage，供下次使用
      localStorage.setItem('last_organization', organizationFromUrl);
      // 清除 sessionStorage 中的企业标识（已使用）
      if (appOrganization) {
        sessionStorage.removeItem('app_organization');
      }
    } else if (appOrganization) {
      // 如果 URL 参数中没有，但 sessionStorage 中有（从应用大平台传递）
      setOrganization(appOrganization);
      // 保存到 localStorage，供下次使用
      localStorage.setItem('last_organization', appOrganization);
      // 清除 sessionStorage 中的企业标识（已使用）
      sessionStorage.removeItem('app_organization');
    } else {
      // 尝试从 localStorage 中获取上次使用的企业标识
      const lastOrganization = localStorage.getItem('last_organization');
      if (lastOrganization) {
        setOrganization(lastOrganization);
      } else {
        // 尝试从之前登录的用户信息中获取组织
        const previousUserInfo = authService.getUserInfo();
        if (previousUserInfo && previousUserInfo.owner && previousUserInfo.owner !== 'built-in') {
          setOrganization(previousUserInfo.owner);
          // 保存到 localStorage，供下次使用
          localStorage.setItem('last_organization', previousUserInfo.owner);
        }
      }
    }
  }, [organizationFromUrl]);

  // 自动登录：如果从 URL 参数中获取到了企业标识，且不是 OAuth2 回调，自动触发登录
  useEffect(() => {
    // 如果正在处理 OAuth2 回调，不自动登录
    if (code || isProcessingRef.current) {
      return;
    }

    // 尝试从多个来源获取企业标识：
    // 1. URL 参数（从后端重定向传递）
    // 2. sessionStorage（从应用大平台传递，跨域可能无法共享）
    // 3. localStorage（之前手动输入保存的）
    const appOrganization = sessionStorage.getItem('app_organization');
    const lastOrganization = localStorage.getItem('last_organization');
    const finalOrganization = organizationFromUrl || appOrganization || lastOrganization;
    
    // 如果从应用大平台跳转过来（有新的 organization 参数），需要检查是否需要清除旧的登录信息
    if (organizationFromUrl || appOrganization) {
      const newOrgName = (organizationFromUrl || appOrganization).trim();
      const currentUserInfo = authService.getUserInfo();
      const currentOwner = currentUserInfo?.owner;
      
      // 如果当前登录用户的 owner 与新传入的 organization 不一致，清除旧的登录信息
      if (currentOwner && currentOwner !== 'built-in' && currentOwner !== newOrgName) {
        // 清除旧的登录信息，强制重新登录
        authService.clearToken();
      }
    }
    
    // 检查是否有有效的 token，如果有且组织信息匹配，则直接跳转到首页
    const token = authService.getToken();
    const isExpired = authService.isTokenExpired();
    const currentUserInfo = authService.getUserInfo();
    const currentOwner = currentUserInfo?.owner;
    
    // 如果有有效 token 且组织信息匹配（或没有新的组织参数），直接跳转
    if (token && !isExpired) {
      // 如果有新的组织参数，需要检查是否匹配
      if (finalOrganization && finalOrganization.trim()) {
        const orgName = finalOrganization.trim();
        // 系统管理员（built-in）可以登录任何组织，直接跳转
        if (currentOwner === 'built-in') {
          const from = location.state?.from?.pathname || '/';
          navigate(from, { replace: true });
          return;
        }
        // 如果当前用户的 owner 与新传入的 organization 不匹配，需要重新登录
        if (currentOwner && currentOwner !== orgName) {
          // 组织不匹配，清除旧信息，继续 OAuth2 流程
          authService.clearToken();
        } else if (currentOwner === orgName) {
          // 组织匹配，直接跳转
          const from = location.state?.from?.pathname || '/';
          navigate(from, { replace: true });
          return;
        }
      } else {
        // 没有新的组织参数，直接跳转
        const from = location.state?.from?.pathname || '/';
        navigate(from, { replace: true });
        return;
      }
    }
    
    // 如果从任何来源获取到了企业标识，立即自动触发登录
    if (finalOrganization && finalOrganization.trim()) {
      const orgName = finalOrganization.trim();
      
      // 保存企业标识到 localStorage
      localStorage.setItem('last_organization', orgName);
      
      // 注意：不要在这里清除 sessionStorage 中的 app_organization
      // 因为如果从应用大平台跳转，可能还没有完成 OAuth2 授权流程
      // 需要在 OAuth2 回调处理时才能清除
      
      // 检查是否需要清除旧的登录信息
      // 只有在组织不匹配时才清除 token，避免不必要的重新登录
      const needClearToken = (organizationFromUrl || appOrganization) && 
                             currentOwner && 
                             currentOwner !== 'built-in' && 
                             currentOwner !== orgName;
      
      if (needClearToken) {
        // 组织不匹配，清除旧的登录信息
        authService.clearToken();
      }
      
      // 跳转到 OAuth2 授权端点
      // 确保 redirect_uri 包含 organization 参数，这样回调时还能获取到
      const redirectUri = `${window.location.origin}/login?organization=${encodeURIComponent(orgName)}`;
      const authorizeUrl = authService.getAuthorizeUrl({
        client_id: orgName,
        redirect_uri: redirectUri,
        // 只有在需要清除 token 时才强制重新登录
        ...(needClearToken ? { prompt: 'login' } : {}),
      });
      
      // 立即跳转到授权页面
      window.location.href = authorizeUrl;
      return;
    }
  }, [organizationFromUrl, code, navigate, location]);

  // 页面加载时，确保清除所有残留的认证信息
  useEffect(() => {
    // 如果没有 code 参数（不是 OAuth 回调），检查是否有残留的认证信息
    if (!code) {
      // 检查是否有 token，如果有但已过期，清除它
      const token = authService.getToken();
      const isExpired = authService.isTokenExpired();
      
      if (token && isExpired) {
        // Token 已过期，清除所有认证信息
        authService.clearToken();
      }
      
      // 如果从应用大平台跳转过来（有 organization 参数），且当前有登录信息，检查是否需要清除
      if (organizationFromUrl) {
        const currentUserInfo = authService.getUserInfo();
        const currentOwner = currentUserInfo?.owner;
        const newOrgName = organizationFromUrl.trim();
        
        // 如果当前登录用户的 owner 与新传入的 organization 不一致，清除旧的登录信息
        if (currentOwner && currentOwner !== 'built-in' && currentOwner !== newOrgName) {
          authService.clearToken();
        }
      }
    }
  }, [code, organizationFromUrl]);

  // 处理 OAuth2 回调
  useEffect(() => {
    // 如果正在处理或没有 code，直接返回
    if (isProcessingRef.current || !code) {
      return;
    }
    
    // 如果这个 code 已经被处理过，直接返回
    // 使用 sessionStorage 来跨渲染周期保存已处理的 code
    const processedCodeKey = `processed_code_${code}`;
    if (sessionStorage.getItem(processedCodeKey)) {
      // 清除 URL 参数并跳转
      window.history.replaceState({}, '', '/login');
      const from = location.state?.from?.pathname || '/';
      navigate(from, { replace: true });
      return;
    }

    const handleCallback = async () => {
      // 防止重复执行
      if (isProcessingRef.current) {
        return;
      }
      isProcessingRef.current = true;
      
      // 标记这个 code 已被处理
      sessionStorage.setItem(processedCodeKey, 'true');
      processedCodeRef.current = code;
      
      // 如果有错误参数，显示错误信息
      if (error) {
        message.error(`登录失败: ${error}`);
        // 清除 URL 参数
        window.history.replaceState({}, '', '/login');
        isProcessingRef.current = false;
        return;
      }

      // 如果有 code，说明是回调（state 是可选的，后端可能不返回）
      if (code) {
        // 注意：state 验证应该由后端完成
        // 前端只负责传递 state 参数，不进行验证
        // 因为跳转到授权页面后，sessionStorage 可能会丢失
        
        // 清除保存的 state（如果存在）
        sessionStorage.removeItem('oauth_state');
        localStorage.removeItem('oauth_state');
        
        // 如果 URL 中没有 organization 参数，尝试从 sessionStorage 获取
        // 这是为了支持从应用大平台跳转时，后端可能没有在回调 URL 中保留 organization 参数
        let finalOrganization = organizationFromUrl;
        if (!finalOrganization) {
          const appOrganization = sessionStorage.getItem('app_organization');
          if (appOrganization) {
            finalOrganization = appOrganization;
            // 更新 URL 参数，确保后续逻辑能正确获取
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.set('organization', appOrganization);
            window.history.replaceState({}, '', newUrl.toString());
          }
        }

        try {
          // 使用授权码换取 token
          // 根据 API 文档，token 请求只需要 grant_type、code 和可选的 state
          const response = await authService.getTokenByCode({ 
            code, 
            ...(state && { state }), // state 是可选的
          });
          
          // 保存 token
          // 后端返回格式：{ code: 0, message: "string", data: { access_token, token_type, expires_in, refresh_token, scope } }
          // 响应拦截器已经处理过，response.data 就是 data 字段的内容
          const tokenData = response.data;
          
          if (tokenData && (tokenData.access_token || tokenData.accessToken)) {
            // 在保存 token 之前，先清除旧的登录信息，确保使用新账号
            authService.clearToken();
            
            authService.saveToken(tokenData);
            
            // 获取用户信息（如果后端返回）
            if (tokenData.user_info) {
              // 确保 is_admin 字段被正确保存（兼容多种格式）
              const userInfo = {
                ...tokenData.user_info,
                // 标准化 is_admin 字段：确保是布尔值
                is_admin: tokenData.user_info.is_admin === true || 
                         tokenData.user_info.is_admin === 1 || 
                         tokenData.user_info.is_admin === 'true' || 
                         tokenData.user_info.is_admin === '1',
              };
              
              // 如果 URL 中有 organization 参数，验证用户信息是否匹配
              // 注意：这里使用 finalOrganization 而不是 organizationFromUrl，因为可能从 sessionStorage 获取
              if (finalOrganization) {
                const expectedOrg = finalOrganization.trim();
                const userOwner = userInfo.owner;
                
                // 系统管理员（built-in）可以登录任何组织，直接通过
                if (userOwner === 'built-in') {
                  // 系统管理员，允许登录
                } else if (userOwner && userOwner !== expectedOrg) {
                  // 如果用户不是系统管理员，且组织不匹配，说明登录的用户不对
                  // 清除刚保存的信息
                  authService.clearToken();
                  message.error('登录用户与预期组织不匹配，请使用正确的账号登录');
                  // 清除 URL 参数，避免循环重定向
                  window.history.replaceState({}, '', '/login');
                  isProcessingRef.current = false;
                  return;
                }
              }
              
              authService.saveUserInfo(userInfo);
              // 保存企业标识到 localStorage，供下次使用
              if (userInfo.owner && userInfo.owner !== 'built-in') {
                localStorage.setItem('last_organization', userInfo.owner);
              }
            } else {
              // Token 中没有 user_info，尝试从 JWT token 中解析用户名，然后调用用户详情接口
              // 尝试解析 JWT token 获取用户名
              let username = null;
              try {
                const accessToken = tokenData.access_token || tokenData.accessToken;
                if (accessToken) {
                  // JWT token 格式：header.payload.signature
                  const payload = JSON.parse(atob(accessToken.split('.')[1]));
                  username = payload.name || payload.sub;
                }
              } catch (err) {
                // 解析失败，忽略
              }
              
              // 如果有用户名，调用用户详情接口获取完整信息
              if (username) {
                try {
                  // 先从 JWT token 中提取 owner（如果存在）
                  let owner = null;
                  try {
                    const accessToken = tokenData.access_token || tokenData.accessToken;
                    if (accessToken) {
                      const payload = JSON.parse(atob(accessToken.split('.')[1]));
                      owner = payload.owner;
                    }
                  } catch (jwtErr) {
                    // 解析失败，忽略
                  }
                  
                  // 如果从 token 中获取不到 owner，尝试从 user_info 中获取
                  if (!owner && tokenData.user_info && tokenData.user_info.owner) {
                    owner = tokenData.user_info.owner;
                  }
                  
                  // 如果还是没有 owner，无法调用用户详情接口
                  if (!owner) {
                    throw new Error('无法获取所属组织信息');
                  }
                  
                  const userDetailResponse = await userService.getUserDetail(owner, username);
                  
                  if (userDetailResponse && userDetailResponse.data) {
                    // 保存完整的用户信息，包括 owner 和 is_admin
                    const fullUserInfo = {
                      name: userDetailResponse.data.name || username,
                      display_name: userDetailResponse.data.display_name || userDetailResponse.data.name || username,
                      username: userDetailResponse.data.name || username,
                      owner: userDetailResponse.data.owner || owner, // 保存 owner 字段
                      is_admin: userDetailResponse.data.is_admin === true || 
                               userDetailResponse.data.is_admin === 1 || 
                               userDetailResponse.data.is_admin === 'true' || 
                               userDetailResponse.data.is_admin === '1',
                      id: userDetailResponse.data.id,
                      // 保留其他字段
                      ...userDetailResponse.data,
                    };
                    
                    // 如果 URL 中有 organization 参数，验证用户信息是否匹配
                    // 注意：这里使用 finalOrganization 而不是 organizationFromUrl，因为可能从 sessionStorage 获取
                    const expectedOrg = finalOrganization || organizationFromUrl;
                    if (expectedOrg) {
                      const expectedOrgTrimmed = expectedOrg.trim();
                      const userOwner = fullUserInfo.owner;
                      
                      // 系统管理员（built-in）可以登录任何组织，直接通过
                      if (userOwner === 'built-in') {
                        // 系统管理员，允许登录
                      } else if (userOwner && userOwner !== expectedOrgTrimmed) {
                        // 如果用户不是系统管理员，且组织不匹配，说明登录的用户不对
                        // 清除刚保存的信息
                        authService.clearToken();
                        message.error('登录用户与预期组织不匹配，请使用正确的账号登录');
                        // 清除 URL 参数，避免循环重定向
                        window.history.replaceState({}, '', '/login');
                        isProcessingRef.current = false;
                        return;
                      }
                    }
                    
                    authService.saveUserInfo(fullUserInfo);
                    // 保存企业标识到 localStorage，供下次使用
                    if (fullUserInfo.owner && fullUserInfo.owner !== 'built-in') {
                      localStorage.setItem('last_organization', fullUserInfo.owner);
                    }
                  } else {
                    throw new Error('用户详情接口返回数据为空');
                  }
                } catch (err) {
                  // 如果获取失败，尝试从 JWT token 中提取 owner
                  try {
                    const accessToken = tokenData.access_token || tokenData.accessToken;
                    if (accessToken) {
                      const payload = JSON.parse(atob(accessToken.split('.')[1]));
                      
                      // 使用 JWT token 中的信息
                      const fallbackUserInfo = {
                        name: username || '用户',
                        username: username,
                        owner: payload.owner || undefined,
                        is_admin: payload.isAdmin === true || payload.isAdmin === 1 || payload.isAdmin === 'true' || payload.isAdmin === '1',
                      };
                      
                      authService.saveUserInfo(fallbackUserInfo);
                      // 保存企业标识到 localStorage，供下次使用
                      if (fallbackUserInfo.owner && fallbackUserInfo.owner !== 'built-in') {
                        localStorage.setItem('last_organization', fallbackUserInfo.owner);
                      }
                    }
                  } catch (jwtErr) {
                    // 如果都失败，使用默认值
                    authService.saveUserInfo({
                      name: username || '用户',
                      username: username,
                      is_admin: false,
                    });
                  }
                }
              } else {
                // 如果无法获取用户名，使用默认值
                authService.saveUserInfo({
                  name: '用户',
                  is_admin: false, // 默认不是管理员
                });
              }
            }
            
            message.success('登录成功');
            // 清除 URL 参数（立即清除，避免重复处理）
            window.history.replaceState({}, '', '/login');
            // 清除 sessionStorage 中的 app_organization（已使用）
            sessionStorage.removeItem('app_organization');
            // 清除已处理的 code 标记（延迟清除，确保跳转完成）
            setTimeout(() => {
              sessionStorage.removeItem(processedCodeKey);
            }, 1000);
            // 跳转到之前尝试访问的页面，如果没有则跳转到首页
            const from = location.state?.from?.pathname || '/';
            navigate(from, { replace: true });
            // 重置处理标志（跳转后组件会卸载，但为了安全还是重置）
            isProcessingRef.current = false;
          } else {
            message.error('登录失败：未获取到 token');
            window.history.replaceState({}, '', '/login');
            isProcessingRef.current = false;
          }
        } catch (err) {
          // 如果状态码是 200 且有 token 数据，说明实际上是成功的，只是被错误拦截器捕获了
          if (err.status === 200 && err.data && (err.data.access_token || err.data.accessToken)) {
            try {
              // 在保存 token 之前，先清除旧的登录信息
              authService.clearToken();
              
              authService.saveToken(err.data);
              
              if (err.data.user_info) {
                // 确保 is_admin 字段被正确保存（兼容多种格式）
                const userInfo = {
                  ...err.data.user_info,
                  // 标准化 is_admin 字段：确保是布尔值
                  is_admin: err.data.user_info.is_admin === true || 
                           err.data.user_info.is_admin === 1 || 
                           err.data.user_info.is_admin === 'true' || 
                           err.data.user_info.is_admin === '1',
                };
                
                // 如果 URL 中有 organization 参数，验证用户信息是否匹配
                // 注意：这里使用 finalOrganization 而不是 organizationFromUrl，因为可能从 sessionStorage 获取
                if (finalOrganization) {
                  const expectedOrg = finalOrganization.trim();
                  const userOwner = userInfo.owner;
                  
                  // 系统管理员（built-in）可以登录任何组织，直接通过
                  if (userOwner === 'built-in') {
                    // 系统管理员，允许登录
                  } else if (userOwner && userOwner !== expectedOrg) {
                    // 如果用户不是系统管理员，且组织不匹配，说明登录的用户不对
                    // 清除刚保存的信息
                    authService.clearToken();
                    message.error('登录用户与预期组织不匹配，请使用正确的账号登录');
                    // 清除 URL 参数，避免循环重定向
                    window.history.replaceState({}, '', '/login');
                    isProcessingRef.current = false;
                    return;
                  }
                }
                
                authService.saveUserInfo(userInfo);
                // 保存企业标识到 localStorage，供下次使用
                if (userInfo.owner && userInfo.owner !== 'built-in') {
                  localStorage.setItem('last_organization', userInfo.owner);
                }
              } else {
                authService.saveUserInfo({
                  name: '用户',
                  is_admin: false, // 默认不是管理员
                });
              }
              
              message.success('登录成功');
              window.history.replaceState({}, '', '/login');
              // 清除 sessionStorage 中的 app_organization（已使用）
              sessionStorage.removeItem('app_organization');
              // 跳转到之前尝试访问的页面，如果没有则跳转到首页
              const from = location.state?.from?.pathname || '/';
              navigate(from, { replace: true });
              isProcessingRef.current = false;
              return;
            } catch (saveError) {
              isProcessingRef.current = false;
            }
          }
          
          // 尝试解析错误信息
          let errorMessage = '登录失败，请重试';
          let isSubscriptionError = false;
          
          if (err.data) {
            // 如果 data 是对象，尝试获取错误信息
            if (typeof err.data === 'object') {
              // OAuth2 错误格式：{ error: "invalid_grant", error_description: "..." }
              const oauthError = err.data.error;
              const oauthErrorDesc = err.data.error_description;
              const errorMsg = err.data.message || err.data.error || '';
              
              // 检查是否是订阅相关的错误
              const errorDataStr = JSON.stringify(err.data);
              isSubscriptionError = (
                errorMsg.includes('订阅') || 
                errorMsg.includes('subscription') ||
                errorDataStr.includes('订阅') ||
                errorDataStr.includes('subscription') ||
                (err.status === 403 && (errorMsg.includes('未订阅') || errorMsg.includes('已过期')))
              );
              
              if (isSubscriptionError) {
                errorMessage = '该应用未订阅或订阅已过期，无法使用';
              } else if (oauthError) {
                // 将 OAuth2 错误代码转换为友好的中文消息
                const errorMessages = {
                  'invalid_grant': '授权码无效或已过期，请重新登录',
                  'invalid_client': '客户端认证失败',
                  'invalid_request': '请求参数错误',
                  'unauthorized_client': '客户端未授权',
                  'unsupported_grant_type': '不支持的授权类型',
                  'invalid_scope': '授权范围无效',
                  'server_error': '服务器错误，请稍后重试',
                  'temporarily_unavailable': '服务暂时不可用，请稍后重试',
                };
                
                errorMessage = errorMessages[oauthError] || oauthErrorDesc || oauthError;
              } else {
                errorMessage = err.data.error_description 
                  || err.data.error 
                  || err.data.message 
                  || JSON.stringify(err.data);
              }
            } else if (typeof err.data === 'string') {
              // 如果是字符串，尝试解析为 JSON
              try {
                const parsed = JSON.parse(err.data);
                const oauthError = parsed.error;
                const oauthErrorDesc = parsed.error_description;
                const errorMsg = parsed.message || parsed.error || '';
                
                // 检查是否是订阅相关的错误
                isSubscriptionError = (
                  errorMsg.includes('订阅') || 
                  errorMsg.includes('subscription') ||
                  err.data.includes('订阅') ||
                  err.data.includes('subscription') ||
                  (err.status === 403 && (errorMsg.includes('未订阅') || errorMsg.includes('已过期')))
                );
                
                if (isSubscriptionError) {
                  errorMessage = '该应用未订阅或订阅已过期，无法使用';
                } else if (oauthError) {
                  const errorMessages = {
                    'invalid_grant': '授权码无效或已过期，请重新登录',
                    'invalid_client': '客户端认证失败',
                    'invalid_request': '请求参数错误',
                    'unauthorized_client': '客户端未授权',
                    'unsupported_grant_type': '不支持的授权类型',
                    'invalid_scope': '授权范围无效',
                    'server_error': '服务器错误，请稍后重试',
                    'temporarily_unavailable': '服务暂时不可用，请稍后重试',
                  };
                  
                  errorMessage = errorMessages[oauthError] || oauthErrorDesc || oauthError;
                } else {
                  errorMessage = parsed.error_description 
                    || parsed.error 
                    || parsed.message 
                    || err.data;
                }
              } catch {
                // 如果解析失败，检查原始字符串是否包含订阅相关关键词
                isSubscriptionError = (
                  err.data.includes('订阅') || 
                  err.data.includes('subscription') ||
                  (err.status === 403 && (err.data.includes('未订阅') || err.data.includes('已过期')))
                );
                errorMessage = isSubscriptionError 
                  ? '该应用未订阅或订阅已过期，无法使用'
                  : err.data;
              }
            }
          } else if (err.message) {
            // 检查错误消息中是否包含订阅相关信息
            isSubscriptionError = (
              err.message.includes('订阅') || 
              err.message.includes('subscription') ||
              (err.status === 403 && (err.message.includes('未订阅') || err.message.includes('已过期')))
            );
            errorMessage = isSubscriptionError 
              ? '该应用未订阅或订阅已过期，无法使用'
              : err.message;
          }
          
          // 如果是订阅错误，使用更明显的提示
          if (isSubscriptionError) {
            message.error({
              content: '该应用未订阅或订阅已过期，无法使用',
              duration: 5, // 显示 5 秒
            });
          } else {
            message.error(errorMessage);
          }
          // 清除 URL 参数
          window.history.replaceState({}, '', '/login');
          // 清除已处理的 code 标记（即使失败也要清除，避免永久阻塞）
          if (processedCodeRef.current === code) {
            sessionStorage.removeItem(processedCodeKey);
            processedCodeRef.current = null;
          }
          isProcessingRef.current = false;
        }
      }
    };

    handleCallback();

    // 清理函数：组件卸载时重置标志
    return () => {
      // 注意：不要在这里重置 isProcessingRef，因为可能正在处理中
      // 只在组件真正卸载时才清理
    };
  }, [code, state, error, navigate, location]);

  // 如果正在处理回调，或者有 organization 参数（自动登录中），显示加载状态
  if (code || (organizationFromUrl && organizationFromUrl.trim())) {
    return (
      <div className='login'>
        <div className='title'>漏洞银行安全培训平台</div>
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16, color: '#666' }}>
            {code ? '正在登录...' : '正在自动登录...'}
          </div>
        </div>
      </div>
    );
  }

  const handleLogin = () => {
    // 验证企业标识是否填写
    const orgName = organization.trim();
    if (!orgName) {
      message.error('请输入企业标识');
      return;
    }
    
    // 保存企业标识到 localStorage，供下次使用
    localStorage.setItem('last_organization', orgName);
    
    // 跳转到 OAuth2 授权端点
    const redirectUri = window.location.origin + '/login';
    
    // 根据 API 文档，client_id 是组织唯一标识
    // 使用输入框中的企业标识（必填）
    const clientId = orgName;
    
    const authorizeUrl = authService.getAuthorizeUrl({
      // client_id: 组织唯一标识，必填
      client_id: clientId,
      // redirect_uri: 重定向URI，不传则使用默认值
      redirect_uri: redirectUri,
    });
    
    // 跳转到授权页面
    window.location.href = authorizeUrl;
  };

  return (
    <div className='login'>
      <div className='title'>漏洞银行安全培训平台</div>
      <div className='login-form'>
        <div style={{ marginBottom: 16 }}>
          <Input
            placeholder="请输入企业标识（必填）"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            size="large"
            allowClear
            onPressEnter={handleLogin}
            required
          />
        </div>
        <Button 
          block 
          type="primary" 
          onClick={handleLogin}
          size="large"
        >
          登录
        </Button>
        <div className='login-bg'></div>
      </div>
    </div>
  )
}

export default Login
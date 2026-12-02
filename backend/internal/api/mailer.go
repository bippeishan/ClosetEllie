package api

import (
	"crypto/tls"
	"fmt"
	"html"
	"mime"
	"net/smtp"
	"strconv"
	"strings"

	"github.com/bippeishan/closetellie/backend/internal/models"
)

func (s *Server) sendPasswordResetEmail(settings models.PlatformSettings, recipient, recipientName, token string) error {
	if settings.SMTPHost == "" || settings.FromEmail == "" {
		return fmt.Errorf("SMTP 邮件服务尚未配置")
	}
	port := settings.SMTPPort
	if port <= 0 {
		port = 587
	}
	addr := settings.SMTPHost + ":" + strconv.Itoa(port)
	link := strings.TrimRight(s.cfg.PublicAppURL, "/") + "/?reset=" + token
	fromName := mime.QEncoding.Encode("UTF-8", settings.FromName)
	subject := mime.QEncoding.Encode("UTF-8", "重置你的衣橱小象密码")
	body := fmt.Sprintf(`您好，%s：

我们收到了重置衣橱小象密码的请求。
请在 30 分钟内打开下面的链接设置新密码：
%s

如果这不是你的操作，可以忽略这封邮件。

衣橱小象`, recipientName, link)
	htmlBody := fmt.Sprintf(`<p>您好，%s：</p><p>我们收到了重置衣橱小象密码的请求。</p><p>请在 30 分钟内打开下面的链接设置新密码：</p><p><a href="%s">重置密码</a></p><p>如果这不是你的操作，可以忽略这封邮件。</p><p>衣橱小象</p>`, html.EscapeString(recipientName), html.EscapeString(link))
	message := strings.Join([]string{
		"From: " + fromName + " <" + settings.FromEmail + ">",
		"To: " + recipient,
		"Subject: " + subject,
		"MIME-Version: 1.0",
		"Content-Type: multipart/alternative; boundary=closetellie-boundary",
		"",
		"--closetellie-boundary",
		"Content-Type: text/plain; charset=UTF-8",
		"",
		body,
		"--closetellie-boundary",
		"Content-Type: text/html; charset=UTF-8",
		"",
		htmlBody,
		"--closetellie-boundary--",
	}, "\r\n")

	var client *smtp.Client
	var err error
	if settings.SMTPSecure {
		conn, dialErr := tls.Dial("tcp", addr, &tls.Config{ServerName: settings.SMTPHost, MinVersion: tls.VersionTLS12})
		if dialErr != nil {
			return dialErr
		}
		client, err = smtp.NewClient(conn, settings.SMTPHost)
	} else {
		client, err = smtp.Dial(addr)
	}
	if err != nil {
		return err
	}
	defer client.Close()

	if !settings.SMTPSecure {
		if ok, _ := client.Extension("STARTTLS"); ok {
			if err := client.StartTLS(&tls.Config{ServerName: settings.SMTPHost, MinVersion: tls.VersionTLS12}); err != nil {
				return err
			}
		}
	}
	if settings.SMTPUsername != "" {
		if err := client.Auth(smtp.PlainAuth("", settings.SMTPUsername, settings.SMTPPassword, settings.SMTPHost)); err != nil {
			return err
		}
	}
	if err := client.Mail(settings.FromEmail); err != nil {
		return err
	}
	if err := client.Rcpt(recipient); err != nil {
		return err
	}
	writer, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := writer.Write([]byte(message)); err != nil {
		_ = writer.Close()
		return err
	}
	return writer.Close()
}
